// Mutation testing control (checks/README.md § Mutation testing).
//
// Control (default): every source Stryker mutates whose seal is missing or stale (source, the tests that killed its
// mutants, test support, Stryker config or version changed), one Stryker run per package. A surviving or uncovered
// mutant blocks a source of a clean layer (checks/mutation-clean.txt, exit 1) and is a warning elsewhere; every source
// that does not block is sealed (reports/mutation/seal.json, git-ignored), which the pre-commit hook checks.
// Inventory (`--inventory [--package web|shared|server]`): every source of the package, reports in
// <package>/reports/mutation/; seals like the control. `--mutate "<repo path>[:<a>-<b>]"` reruns a file (sealed) or
// lines (never sealed) while fixing. One Stryker at a time on the machine; tests failing before any mutation: exit 2,
// nothing sealed.
//
// `--dry` lists the sources to mutate and stops.
//
// Usage: node checks/mutation.ts [--dry] [--inventory [--package <name>]] [--mutate <repo path>[:a-b],…]
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import {
  CLEAN_LIST,
  PACKAGES,
  SEAL_FILE,
  formatMutant,
  hash,
  isClean,
  mutatedSources,
  packageOf,
  parseCleanList,
  remainingMutants,
  staleReason,
  strykerConfigPath,
  supportHash,
  testFileIndex,
  testFilesOf,
  toPosix,
  type Package,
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
  },
})
const root = toPosix(spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim())
const read: Read = (file) => (existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : null)
const files = spawnSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
  .stdout.split('\n')
  .filter((file) => file && existsSync(join(root, file)))
const readJson = <T>(file: string) => JSON.parse(read(file) ?? 'null') as T
const readConfig = (pkg: Package) => readJson<StrykerConfig>(strykerConfigPath(pkg))
const strykerVersion = readJson<{ version: string }>('node_modules/@stryker-mutator/core/package.json').version
const clean = parseCleanList(read(CLEAN_LIST))
const seals = readJson<Record<string, Seal> | null>(SEAL_FILE) ?? {}
const scope = mutatedSources(files, readConfig)

interface Run {
  /** Repo paths. */
  sources: string[]
  /** Stryker patterns, package-relative. */
  mutate: string[]
  seal: boolean
  /** Sources mutated on a line range only (`--mutate <path>:<a>-<b>`): never sealed. */
  partial?: Set<string>
  inventory?: boolean
}
const runs = new Map<Package, Run>()
if (values.mutate) {
  for (const spec of values.mutate.split(',').map((s) => s.trim())) {
    const pkg = packageOf(spec)
    const run: Run = runs.get(pkg) ?? { sources: [], mutate: [], seal: true, partial: new Set() }
    const source = spec.replace(/:\d+-\d+$/, '')
    if (source !== spec) run.partial?.add(source)
    run.sources.push(source)
    run.mutate.push(spec.slice(pkg.dir.length))
    runs.set(pkg, run)
  }
} else {
  for (const [pkg, sources] of scope) {
    if (values.inventory) {
      if (!values.package || values.package === pkg.name)
        runs.set(pkg, { sources, mutate: readConfig(pkg).mutate, seal: true, inventory: true })
      continue
    }
    const support = supportHash(pkg, files, read, strykerVersion)
    const stale = sources
      .map((file) => ({ file, reason: staleReason(file, seals[file], { read, support, clean: isClean(file, clean) }) }))
      .filter(({ reason }) => reason)
    if (!stale.length) continue
    console.log(`${pkg.name}: ${stale.length} source(s) to mutate`)
    for (const { file, reason } of stale) console.log(`  ${file} (${reason})`)
    const sourcesToRun = stale.map(({ file }) => file)
    runs.set(pkg, { sources: sourcesToRun, mutate: sourcesToRun.map((f) => f.slice(pkg.dir.length)), seal: true })
  }
}
if (values.dry) process.exit(0)
if (!runs.size) {
  console.log('Every mutated source has a current seal.')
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

let blocked = 0
for (const pkg of PACKAGES) {
  const run = runs.get(pkg)
  if (!run) continue
  const outDir = run.inventory ? 'reports/mutation' : 'reports/mutation/control'
  // Contents as Stryker starts: a file edited during the run is not sealed with its new content.
  const atStart = new Map(files.filter((file) => packageOf(file) === pkg).map((file) => [file, read(file)]))
  const support = supportHash(pkg, files, (file) => atStart.get(file) ?? read(file), strykerVersion)
  const { $schema: _schema, ...base } = readConfig(pkg)
  const config = {
    ...base,
    mutate: run.mutate,
    incremental: false,
    reporters: ['json', 'html', 'clear-text', 'progress'],
    jsonReporter: { fileName: `${outDir}/mutation.json` },
    htmlReporter: { fileName: `${outDir}/index.html` },
  }
  const configPath = `${pkg.dir}reports/mutation/control/stryker.config.json`
  mkdirSync(join(root, pkg.dir, 'reports/mutation/control'), { recursive: true })
  writeFileSync(join(root, configPath), JSON.stringify(config, null, 2))
  console.log(`\n${pkg.name}: Stryker on ${run.sources.length} source(s)`)
  const { status } = spawnSync('pnpm', ['stryker', 'run', 'reports/mutation/control/stryker.config.json'], {
    cwd: join(root, pkg.dir),
    stdio: 'inherit',
    shell: true,
  })
  if (status !== 0) {
    console.error(`${pkg.name}: Stryker failed (exit ${status}): nothing sealed.`)
    process.exit(2)
  }
  const report = readJson<Report>(`${pkg.dir}${outDir}/mutation.json`)
  const testFileById = testFileIndex(report, pkg)
  const mutantsBySource = new Map(
    Object.entries(report.files).map(([file, { mutants }]) => [pkg.dir + toPosix(file), mutants]),
  )
  const warnings: string[] = []
  const blocking: string[] = []
  for (const source of run.sources) {
    const mutants = mutantsBySource.get(source) ?? []
    const remaining = remainingMutants(mutants)
    const lines = remaining.map((m) => formatMutant(source, m))
    if (remaining.length && isClean(source, clean)) blocking.push(...lines)
    else {
      warnings.push(...lines)
      if (run.seal && !run.partial?.has(source)) {
        const tests = testFilesOf(mutants, testFileById)
        seals[source] = {
          source: hash(atStart.get(source) ?? ''),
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
