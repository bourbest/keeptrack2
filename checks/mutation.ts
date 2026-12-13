// Mutation testing control (checks/README.md § Mutation testing).
//
// Control (default): the sources changed since the base (merge-base with origin/master, committed or not) that Stryker
// mutates and whose seal is missing or stale, one Stryker run per package, mutating only the top-level declarations
// changed since the base (a new file: all of it), or since its seal when only its source changed. Sources sealed before
// run only the test files behind their seals and those changed since the base; a source left with a mutant runs again
// with every related test. A surviving or uncovered mutant blocks a source of a clean layer (checks/mutation-clean.txt,
// exit 1) and is a warning elsewhere; every source that does not block is sealed (reports/mutation/seal.json,
// git-ignored), which the pre-commit hook checks.
// Inventory (`--inventory`): every source of the package, reports in
// <package>/reports/mutation/; seals like the control. `--mutate "<repo path>[:<a>-<b>]"` reruns a file (sealed) or
// lines (never sealed) while fixing. One Stryker at a time on the machine; tests failing before any mutation: exit 2,
// nothing sealed.
//
// `--dry` lists the sources to mutate and stops.
//
// Usage: node checks/mutation.ts [--dry] [--base <commit>] [--package <name>] [--inventory] [--mutate <repo path>[:a-b],…]
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import {
  CLEAN_LIST,
  changedLines,
  PACKAGES,
  SEAL_FILE,
  formatMutant,
  hash,
  isClean,
  mutatePatterns,
  mutatedSources,
  packageOf,
  parseCleanList,
  remainingMutants,
  sealedSource,
  selectTestFiles,
  staleReason,
  strykerConfigPath,
  supportHash,
  testFileIndex,
  testFilesOf,
  toPosix,
  type Mutant,
  type Package,
  type Range,
  type Read,
  type Report,
  type Seal,
  type StrykerConfig,
} from './lib/mutation.ts'

const { values } = parseArgs({
  options: {
    dry: { type: 'boolean' },
    inventory: { type: 'boolean' },
    package: { type: 'string' },
    mutate: { type: 'string' },
    base: { type: 'string' },
  },
})
const root = toPosix(spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim())
const git = (...args: string[]) => {
  const { status, stdout, stderr } = spawnSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  })
  if (status !== 0) throw new Error(`git ${args.join(' ')}: ${stderr.trim()}`)
  return stdout
}
const gitSucceeds = (...args: string[]) => spawnSync('git', args, { cwd: root, stdio: 'ignore' }).status === 0
const read: Read = (file) => (existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : null)
/** The file's blob id, line endings normalized by git; `write` stores it, for a later run to diff against. */
const blobOf = (file: string, write = false) =>
  existsSync(join(root, file)) ? git('hash-object', ...(write ? ['-w'] : []), '--', file).trim() : null
const list = (text: string) => text.split('\0').filter(Boolean)
const files = list(git('ls-files', '-coz', '--exclude-standard')).filter((file) => existsSync(join(root, file)))
const readJson = <T>(file: string) => JSON.parse(read(file) ?? 'null') as T
const readConfig = (pkg: Package) => readJson<StrykerConfig>(strykerConfigPath(pkg))
const strykerVersion = readJson<{ version: string }>('node_modules/@stryker-mutator/core/package.json').version
const clean = parseCleanList(read(CLEAN_LIST))
const seals = readJson<Record<string, Seal> | null>(SEAL_FILE) ?? {}
const scope = mutatedSources(files, readConfig)

interface Run {
  /** Repo paths. */
  sources: string[]
  /** Lines to mutate by source, null or absent: all of it. */
  lines: Map<string, Range[] | null>
  seal: boolean
  /** Sources mutated on a line range only (`--mutate <path>:<a>-<b>`): never sealed. */
  partial?: Set<string>
  /** Sources mutated since their seal only: their other declarations keep the tests of the seal. */
  sinceSeal?: Set<string>
  /** Repo paths of the test files to run; null or absent: every related test. */
  testFiles?: string[] | null
  inventory?: boolean
}
const runs = new Map<Package, Run>()
const sealedWithoutRun: string[] = []
if (values.mutate) {
  for (const spec of values.mutate.split(',').map((s) => s.trim())) {
    const pkg = packageOf(spec)
    const run: Run = runs.get(pkg) ?? { sources: [], lines: new Map(), seal: true, partial: new Set() }
    const match = /^(.*):(\d+)-(\d+)$/.exec(spec)
    const source = match?.[1] ?? spec
    if (match) {
      run.partial?.add(source)
      run.lines.set(source, [...(run.lines.get(source) ?? []), [Number(match[2]), Number(match[3])]])
    }
    if (!run.sources.includes(source)) run.sources.push(source)
    runs.set(pkg, run)
  }
} else if (values.inventory) {
  for (const [pkg, sources] of scope)
    if (!values.package || values.package === pkg.name)
      runs.set(pkg, { sources, lines: new Map(), seal: true, inventory: true })
} else {
  const base = values.base ?? git('merge-base', 'HEAD', 'origin/master').trim()
  const untracked = new Set(list(git('ls-files', '-oz', '--exclude-standard')))
  const changed = new Set([...list(git('diff', '--name-only', '-z', base, '--')), ...untracked])
  const changedTests = [...changed].filter((file) => /\.test\.tsx?$/.test(file) && existsSync(join(root, file)))
  console.log(`Base ${base.slice(0, 10)}: ${changed.size} file(s) changed since.`)
  for (const [pkg, sources] of scope) {
    if (values.package && values.package !== pkg.name) continue
    const support = supportHash(pkg, files, read, strykerVersion)
    const context = { read, blob: (file: string) => blobOf(file), support }
    const stale = sources
      .filter((file) => changed.has(file))
      .map((file) => ({ file, reason: staleReason(file, seals[file], { ...context, clean: isClean(file, clean) }) }))
      .filter(({ reason }) => reason)
    const run: Run = { sources: [], lines: new Map(), seal: true, sinceSeal: new Set() }
    for (const { file, reason } of stale) {
      // Only the source changed since its seal: the declarations changed since then, as if the sealed content were merged.
      const sealed = sealedSource(file, seals[file], context)
      const current = sealed && gitSucceeds('cat-file', '-e', sealed) ? blobOf(file, true) : null
      const sinceSeal = sealed && current ? changedLines(git('diff', '-W', '--no-color', sealed, current)) : null
      if (sinceSeal) run.sinceSeal?.add(file)
      const lines =
        sinceSeal ?? (untracked.has(file) ? null : changedLines(git('diff', '-W', '--no-color', base, '--', file)))
      if (lines?.length === 0) {
        sealedWithoutRun.push(file)
        continue
      }
      run.sources.push(file)
      run.lines.set(file, lines)
      const where = lines ? `lines ${lines.map(([from, to]) => `${from}-${to}`).join(', ')}` : 'all of it'
      console.log(`  ${file} (${reason}; ${sinceSeal ? 'since its seal' : 'since the base'}: ${where})`)
    }
    if (!run.sources.length) continue
    run.testFiles = selectTestFiles(
      run.sources,
      seals,
      changedTests.filter((test) => packageOf(test) === pkg),
    )
    const tests = run.testFiles ? `${run.testFiles.length} test file(s)` : 'every related test'
    console.log(`${pkg.name}: ${run.sources.length} source(s) to mutate, ${tests}`)
    runs.set(pkg, run)
  }
  // Only deletions between declarations: no mutant to run; the seal keeps its tests.
  for (const file of sealedWithoutRun) {
    const seal = seals[file]
    seals[file] = {
      source: blobOf(file, true) ?? '',
      tests: Object.fromEntries(Object.keys(seal?.tests ?? {}).map((test) => [test, hash(read(test) ?? '')])),
      support: supportHash(packageOf(file), files, read, strykerVersion),
      remaining: seal?.remaining ?? 0,
      sealedOn: new Date().toISOString(),
    }
  }
  if (sealedWithoutRun.length)
    console.log(`Sealed without a run (no changed declaration): ${sealedWithoutRun.join(', ')}`)
}
if (values.dry) process.exit(0)
if (sealedWithoutRun.length) {
  mkdirSync(join(root, 'reports/mutation'), { recursive: true })
  writeFileSync(join(root, SEAL_FILE), JSON.stringify(seals, null, 2))
}
if (!runs.size) {
  console.log('Every changed source Stryker mutates has a current seal.')
  process.exit(0)
}

const lock = join(tmpdir(), 'keeptrack-stryker.lock')
const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
for (let waited = false; ; waited = true) {
  const holder = existsSync(lock) ? Number(readFileSync(lock, 'utf8')) : 0
  if (!holder || holder === process.pid || !isAlive(holder)) break
  if (!waited) console.log(`Waiting for the Stryker run of process ${holder} (${lock})…`)
  spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'])
}
writeFileSync(lock, String(process.pid))
process.on('exit', () => rmSync(lock, { force: true }))

/** One Stryker run of `pkg`, its JSON report; exit 2 when Stryker fails. */
const stryker = (pkg: Package, mutate: string[], outDir: string, testFiles: string[] | null): Report => {
  const { $schema: _schema, ...base } = readConfig(pkg)
  const config = {
    ...base,
    mutate,
    ...(testFiles && { testFiles: testFiles.map((file) => file.slice(pkg.dir.length)) }),
    incremental: false,
    reporters: ['json', 'html', 'clear-text', 'progress'],
    jsonReporter: { fileName: `${outDir}/mutation.json` },
    htmlReporter: { fileName: `${outDir}/index.html` },
  }
  mkdirSync(join(root, pkg.dir, outDir), { recursive: true })
  writeFileSync(join(root, pkg.dir, outDir, 'stryker.config.json'), JSON.stringify(config, null, 2))
  const { status } = spawnSync('pnpm', ['stryker', 'run', `${outDir}/stryker.config.json`], {
    cwd: join(root, pkg.dir),
    stdio: 'inherit',
    shell: true,
  })
  if (status !== 0) {
    console.error(`${pkg.name}: Stryker failed (exit ${status}): nothing sealed.`)
    process.exit(2)
  }
  return readJson<Report>(`${pkg.dir}${outDir}/mutation.json`)
}

const mutantsBySource = (report: Report, pkg: Package) =>
  new Map(Object.entries(report.files).map(([file, { mutants }]) => [pkg.dir + toPosix(file), mutants]))

let blocked = 0
for (const pkg of PACKAGES) {
  const run = runs.get(pkg)
  if (!run) continue
  const outDir = run.inventory ? 'reports/mutation' : 'reports/mutation/control'
  // Contents as Stryker starts: a file edited during the run is not sealed with its new content. Blobs written: the
  // next run diffs against them.
  const atStart = new Map(files.filter((file) => packageOf(file) === pkg).map((file) => [file, read(file)]))
  const sealable = (file: string) => run.seal && !run.partial?.has(file)
  const blobs = new Map(run.sources.map((file) => [file, sealable(file) ? blobOf(file, true) : null]))
  const support = supportHash(pkg, files, (file) => atStart.get(file) ?? read(file), strykerVersion)
  const patterns = (sources: string[]) =>
    sources.flatMap((file) => mutatePatterns(file.slice(pkg.dir.length), run.lines.get(file) ?? null))
  const testFiles = run.testFiles ?? null
  console.log(`\n${pkg.name}: Stryker on ${run.sources.length} source(s)`)
  const report = stryker(pkg, run.inventory ? readConfig(pkg).mutate : patterns(run.sources), outDir, testFiles)
  const mutants = mutantsBySource(report, pkg)
  const testFileById = testFileIndex(report, pkg)
  const killingTests = new Map(run.sources.map((file) => [file, testFilesOf(mutants.get(file) ?? [], testFileById)]))
  // A mutant left by a filtered run may die to a test outside the filter: its sources run again with every test.
  const left = testFiles ? run.sources.filter((file) => remainingMutants(mutants.get(file) ?? []).length) : []
  if (left.length) {
    console.log(
      `\n${pkg.name}: mutants left with the selected tests in ${left.length} source(s), rerun with every test`,
    )
    const all = stryker(pkg, patterns(left), `${outDir}/all-tests`, null)
    const allById = testFileIndex(all, pkg)
    const allMutants = mutantsBySource(all, pkg)
    for (const file of left) {
      const rerun = allMutants.get(file) ?? []
      mutants.set(file, rerun)
      killingTests.set(file, [...new Set([...(killingTests.get(file) ?? []), ...testFilesOf(rerun, allById)])].sort())
    }
  }
  const warnings: string[] = []
  const blocking: string[] = []
  for (const source of run.sources) {
    const remaining = remainingMutants(mutants.get(source) ?? ([] as Mutant[]))
    const lines = remaining.map((m) => formatMutant(source, m))
    if (remaining.length && isClean(source, clean)) blocking.push(...lines)
    else {
      warnings.push(...lines)
      const blob = blobs.get(source)
      if (blob) {
        const previous = run.sinceSeal?.has(source) ? Object.keys(seals[source]?.tests ?? {}) : []
        const tests = [...new Set([...previous, ...(killingTests.get(source) ?? [])])].sort()
        seals[source] = {
          source: blob,
          tests: Object.fromEntries(tests.map((test) => [test, hash(atStart.get(test) ?? read(test) ?? '')])),
          support,
          remaining: remaining.length,
          sealedOn: new Date().toISOString(),
        }
      }
    }
  }
  if (warnings.length)
    console.log(`\n${pkg.name}: ${warnings.length} warning(s), outside the clean layers\n${warnings.join('\n')}`)
  if (blocking.length) console.log(`\n${pkg.name}: ${blocking.length} BLOCKING mutant(s)\n${blocking.join('\n')}`)
  blocked += blocking.length
  if (run.seal) {
    mkdirSync(join(root, 'reports/mutation'), { recursive: true })
    writeFileSync(join(root, SEAL_FILE), JSON.stringify(seals, null, 2))
  }
}
if (!values.mutate) console.log(blocked ? `\n${blocked} blocking mutant(s): not sealed.` : '\nSealed.')
process.exit(blocked ? 1 : 0)
