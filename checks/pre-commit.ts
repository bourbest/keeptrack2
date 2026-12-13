// Git pre-commit hook (installed by checks/install-hooks.ts), for Claude Code's commits only (CLAUDECODE=1): each staged
// source Stryker mutates needs a current seal of its staged content (node checks/mutation.ts), and the commit may not
// add a `Stryker disable`, change a Stryker filter or the ignorers, or drop a clean layer (checks/README.md). A merge is
// not checked; an error in the check lets the commit through with a message.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  CLEAN_LIST,
  SEAL_FILE,
  isClean,
  mutatedSources,
  parseCleanList,
  ratchetFindings,
  staleReason,
  strykerConfigPath,
  supportHash,
  type Read,
  type Seal,
  type StrykerConfig,
} from './lib/mutation.ts'

if (process.env.CLAUDECODE !== '1') process.exit(0)

const git = (...args: string[]) => {
  const { status, stdout } = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return status === 0 ? stdout : null
}
const gitOut = (...args: string[]) => git(...args) ?? ''
const root = gitOut('rev-parse', '--show-toplevel').trim()
if (existsSync(join(root, '.git', 'MERGE_HEAD'))) process.exit(0)

try {
  const fromIndex: Read = (file) => git('show', `:${file}`)
  const indexBlob = (file: string) => git('rev-parse', `:${file}`)?.trim() ?? null
  const fromHead: Read = (file) => git('show', `HEAD:${file}`)
  const changed = gitOut('diff', '--cached', '--name-only', '--no-renames').split('\n').filter(Boolean)
  const staged = gitOut('diff', '--cached', '--name-only', '--diff-filter=ACMR').split('\n').filter(Boolean)

  const added = new Map<string, string[]>()
  let current: string[] | undefined
  for (const line of gitOut('diff', '--cached', '-U0', '--no-renames').split('\n')) {
    if (line.startsWith('+++ ')) added.set(line.slice(6), (current = []))
    else if (line.startsWith('+') && current) current.push(line.slice(1))
  }
  const findings = ratchetFindings({ added, changed, before: fromHead, after: fromIndex })

  const indexFiles = gitOut('ls-files').split('\n').filter(Boolean)
  const strykerVersion = (
    JSON.parse(readFileSync(join(root, 'node_modules/@stryker-mutator/core/package.json'), 'utf8')) as {
      version: string
    }
  ).version
  const clean = parseCleanList(fromIndex(CLEAN_LIST))
  const seals = existsSync(join(root, SEAL_FILE))
    ? (JSON.parse(readFileSync(join(root, SEAL_FILE), 'utf8')) as Record<string, Seal>)
    : {}
  for (const [pkg, sources] of mutatedSources(
    staged,
    (p) => JSON.parse(fromIndex(strykerConfigPath(p)) ?? '{"mutate":[]}') as StrykerConfig,
  )) {
    const support = supportHash(pkg, indexFiles, fromIndex, strykerVersion)
    for (const file of sources) {
      const reason = staleReason(file, seals[file], {
        read: fromIndex,
        blob: indexBlob,
        support,
        clean: isClean(file, clean),
      })
      if (reason) findings.push(`${file}: no current mutation seal of its staged content (${reason})`)
    }
  }

  if (findings.length) {
    console.error(
      `pre-commit: ${findings.length} finding(s)\n${findings.join('\n')}\n` +
        'Seal: node checks/mutation.ts. A Stryker filter, ignorer or clean layer change is the developer’s call.',
    )
    process.exit(1)
  }
} catch (error) {
  console.warn(
    `pre-commit: the mutation check failed, skipped (${error instanceof Error ? error.message : String(error)}).`,
  )
}
