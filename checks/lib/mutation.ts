// Mutation testing control: scope, clean layers and seals (checks/README.md). Pure functions over a `read(path)` that
// returns a file's content (working tree for the control, git index for the pre-commit hook), or null when absent.
import { createHash } from 'node:crypto'
import { matchesGlob } from 'node:path'

export interface Package {
  name: 'server' | 'shared' | 'web'
  /** Repo-relative folder, '' for the root. */
  dir: string
  /** Globs of its tests' support files (fixtures, helpers, vitest config). */
  support: string[]
}

/** The part of a Stryker config the control reads. */
export interface StrykerConfig {
  mutate: string[]
  [key: string]: unknown
}

/** A mutant of Stryker's JSON report (mutation-testing-report-schema). */
export interface Mutant {
  status: 'Killed' | 'Survived' | 'NoCoverage' | 'Timeout' | 'CompileError' | 'RuntimeError' | 'Ignored' | 'Pending'
  mutatorName: string
  replacement?: string
  location: { start: { line: number; column: number } }
  killedBy?: string[]
  coveredBy?: string[]
}

export interface Report {
  files: Record<string, { mutants: Mutant[] }>
  testFiles?: Record<string, { tests: { id: string }[] }>
}

export interface Seal {
  /** Git blob id of the sealed content (written to the object store: the next run diffs against it). */
  source: string
  tests: Record<string, string>
  support: string
  remaining: number
  sealedOn?: string
}

/** A file's content, or null when absent. */
export type Read = (file: string) => string | null

/** A file's git blob id (line endings normalized by git), or null when absent. */
export type Blob = (file: string) => string | null

/** What a seal is checked against: contents and blob ids (working tree or index), the package's support hash. */
export interface SealContext {
  read: Read
  blob: Blob
  support: string
}

/** Inclusive line range, 1-based. */
export type Range = [number, number]

/** The packages Stryker mutates: repo-relative folder (prefix), files of their tests' support (fixtures, helpers). */
export const PACKAGES: Package[] = [
  { name: 'server', dir: 'server/', support: ['server/vitest.config.ts', 'server/src/testing/**'] },
  { name: 'shared', dir: 'shared/', support: [] },
  { name: 'web', dir: '', support: ['vite.config.ts', 'src/api/fixtures/**'] },
]

export const CLEAN_LIST = 'checks/mutation-clean.txt'
export const SEAL_FILE = 'reports/mutation/seal.json'

export const packageOf = (file: string): Package => PACKAGES.find((p) => file.startsWith(p.dir)) ?? PACKAGES[2]

export const strykerConfigPath = (pkg: Package) => `${pkg.dir}stryker.config.json`

/** Files that change what Stryker does for every source of the package: its config, ignorers, the plugin. */
export const configFiles = (pkg: Package) => [strykerConfigPath(pkg), `${pkg.dir}stryker-ignorers.ts`]

/** Stryker's `mutate` semantics: patterns in order, a `!` pattern removes what the previous ones added. */
export const inMutateScope = (relative: string, patterns: string[]) => {
  let inScope = false
  for (const pattern of patterns) {
    if (pattern.startsWith('!')) {
      if (matchesGlob(relative, pattern.slice(1))) inScope = false
    } else if (matchesGlob(relative, pattern)) inScope = true
  }
  return inScope
}

/** Repo-relative sources Stryker mutates, among `files`, by package. */
export const mutatedSources = (files: string[], readConfig: (pkg: Package) => StrykerConfig) => {
  const byPackage = new Map<Package, string[]>()
  for (const pkg of PACKAGES) {
    const { mutate } = readConfig(pkg)
    const sources = files.filter((file) => packageOf(file) === pkg && inMutateScope(file.slice(pkg.dir.length), mutate))
    if (sources.length) byPackage.set(pkg, sources)
  }
  return byPackage
}

export const parseCleanList = (text: string | null) =>
  (text ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))

export const isClean = (file: string, cleanPatterns: string[]) =>
  cleanPatterns.some((pattern) => matchesGlob(file, pattern))

/** sha256 of a text, line endings normalized (autocrlf: the index holds LF, a checkout may hold CRLF). */
export const hash = (text: string) => createHash('sha256').update(text.replaceAll('\r\n', '\n')).digest('hex')

/** One hash for the files every seal of the package depends on: support files, Stryker config and its version. */
export const supportHash = (pkg: Package, files: string[], read: Read, strykerVersion: string) => {
  const support = files.filter((file) => pkg.support.some((pattern) => matchesGlob(file, pattern)))
  const parts = [...new Set([...configFiles(pkg), ...support])].sort().map((file) => `${file}\0${read(file) ?? ''}`)
  return hash([strykerVersion, ...parts].join('\0'))
}

/** Survived and uncovered mutants: what the control does not tolerate. A timeout counts as killed. */
export const remainingMutants = (mutants: Mutant[]) =>
  mutants.filter((m) => m.status === 'Survived' || m.status === 'NoCoverage')

/**
 * The test files a source's verdicts rest on: those that killed its mutants (Stryker stops at the first), and for a
 * timeout those that covered it. A test file outside them changing cannot turn a killed mutant into a survivor.
 */
export const testFilesOf = (
  mutants: Pick<Mutant, 'status' | 'killedBy' | 'coveredBy'>[],
  testFileById: Map<string, string>,
) => {
  const files = new Set<string>()
  for (const m of mutants) {
    const ids = m.status === 'Killed' ? (m.killedBy ?? []) : m.status === 'Timeout' ? (m.coveredBy ?? []) : []
    for (const id of ids) {
      const file = testFileById.get(id)
      if (file) files.add(file)
    }
  }
  return [...files].sort()
}

export const testFileIndex = (report: Report, pkg: Package) => {
  const index = new Map<string, string>()
  for (const [file, { tests }] of Object.entries(report.testFiles ?? {}))
    for (const test of tests) index.set(test.id, pkg.dir + toPosix(file))
  return index
}

export const toPosix = (file: string) => file.replaceAll('\\', '/')

const changedTest = (seal: Seal, read: Read) =>
  Object.entries(seal.tests).find(([test, testHash]) => testHash !== hash(read(test) ?? ''))?.[0]

/**
 * Whether `file`'s seal still holds for the contents `context` gives: same source, same tests behind its verdicts, same
 * support and config, and no mutant left when it sits in a clean layer. Returns the reason it does not, or null.
 */
export const staleReason = (
  file: string,
  seal: Seal | undefined,
  { read, blob, support, clean }: SealContext & { clean: boolean },
): string | null => {
  if (!seal) return 'never sealed'
  if (seal.source !== blob(file)) return 'source changed'
  if (seal.support !== support) return 'test support, Stryker config or version changed'
  const test = changedTest(seal, read)
  if (test) return `${test} changed`
  if (clean && seal.remaining > 0) return `${seal.remaining} mutant(s) left in a clean layer`
  return null
}

/**
 * The sealed blob of a file whose source alone changed since a seal with no mutant left: the run mutates only the
 * declarations changed since then. Null otherwise (no seal, mutants left, tests or support changed): the declarations
 * changed since the base are mutated.
 */
export const sealedSource = (file: string, seal: Seal | undefined, { read, blob, support }: SealContext) =>
  seal?.remaining === 0 && seal.source !== blob(file) && seal.support === support && !changedTest(seal, read)
    ? seal.source
    : null

/**
 * The line ranges of the new side of a `git diff -W` (function context: the top-level declarations changed), merged;
 * none for a pure deletion, null for a new file (all of it).
 */
export const changedLines = (diff: string): Range[] | null => {
  if (/^--- \/dev\/null$/m.test(diff)) return null
  const ranges: Range[] = []
  for (const [, start, count] of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
    const length = count === undefined ? 1 : Number(count)
    if (length === 0) continue
    const range: Range = [Number(start), Number(start) + length - 1]
    const last = ranges.at(-1)
    if (last && range[0] <= last[1] + 1) last[1] = Math.max(last[1], range[1])
    else ranges.push(range)
  }
  return ranges
}

/** Stryker's `mutate` patterns for a package-relative source: one per line range, the file alone for all of it. */
export const mutatePatterns = (relative: string, ranges: Range[] | null) =>
  ranges === null ? [relative] : ranges.map(([a, b]) => `${relative}:${a}-${b}`)

/**
 * The test files a run of `sources` needs: those behind their seals, plus the test files changed since the base (one
 * may now kill their mutants). Null, every related test, when a source has none on record.
 */
export const selectTestFiles = (sources: string[], seals: Record<string, Seal>, changedTests: string[]) => {
  const files = new Set(changedTests)
  for (const source of sources) {
    const tests = Object.keys(seals[source]?.tests ?? {})
    if (!tests.length) return null
    for (const test of tests) files.add(test)
  }
  return [...files].sort()
}

export const formatMutant = (file: string, m: Mutant) =>
  `${file}:${m.location.start.line}  ${m.status === 'NoCoverage' ? 'no coverage' : 'survived'}  ${m.mutatorName}` +
  (m.replacement === undefined ? '' : ` → ${m.replacement.replaceAll(/\s+/g, ' ').slice(0, 80)}`)

const STRYKER_DISABLE = /Stryker\s+(disable|restore)/

/** Keys of a Stryker config that decide what is mutated: changing them is the developer's call. */
const FILTER_KEYS = ['mutate', 'ignorers', 'ignorePatterns', 'ignoreStatic', 'mutator', 'plugins']

/**
 * What a commit may not do on its own (Claude's commits): add a `Stryker disable`, change a Stryker filter or the
 * ignorers, drop a clean layer. `added` = added lines by file; `before` / `after` read HEAD and the index.
 */
export const ratchetFindings = ({
  added,
  changed,
  before,
  after,
}: {
  added: Map<string, string[]>
  changed: string[]
  before: Read
  after: Read
}) => {
  const findings: string[] = []
  for (const [file, lines] of added)
    for (const line of lines) if (STRYKER_DISABLE.test(line)) findings.push(`${file}: adds "${line.trim()}"`)
  for (const pkg of PACKAGES) {
    const config = strykerConfigPath(pkg)
    if (changed.includes(config)) {
      const [old, now] = [before(config), after(config)].map((text): Record<string, unknown> =>
        text ? (JSON.parse(text) as Record<string, unknown>) : {},
      )
      for (const key of FILTER_KEYS)
        if (JSON.stringify(old[key]) !== JSON.stringify(now[key])) findings.push(`${config}: changes "${key}"`)
    }
    const ignorers = `${pkg.dir}stryker-ignorers.ts`
    if (changed.includes(ignorers)) findings.push(`${ignorers}: changes the ignorers`)
  }
  if (changed.includes(CLEAN_LIST)) {
    const now = new Set(parseCleanList(after(CLEAN_LIST)))
    for (const layer of parseCleanList(before(CLEAN_LIST)))
      if (!now.has(layer)) findings.push(`${CLEAN_LIST}: drops the clean layer ${layer}`)
  }
  return findings
}
