// `pnpm dev:old:build`: installs and builds the old app (../keeptrack/client) for `pnpm dev:old`, with Node 10 portable
// (downloaded into server/.dev-data/old-app/node/ when missing, checksum verified). Its sources and lock file are left
// untouched; two fixes in its node_modules/ only, its lock being older than the code:
// - sapin 1.0.4: the code imports validators (`isEqualToField`, `requiredIfOtherFieldIsGiven`, `oneOf`) the locked
//   1.0.2 does not have;
// - exceljs' own temp 0.8.3 removed: babel rejects its octal literal, the hoisted temp 0.9.0 (same API) serves it.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DATA_DIR } from './dev-db'
import { NODE10_DIR, OLD_APP } from './dev-old-paths'

const VERSION = 'v10.24.1'
const ARCHIVE = `node-${VERSION}-win-x64`

const run = (command: string, args: string[], cwd: string) => {
  process.stdout.write(`> ${command} ${args.join(' ')}\n`)
  const { status } = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, PATH: `${NODE10_DIR};${process.env.PATH}` },
  })
  if (status !== 0) throw new Error(`${command} ${args.join(' ')}: exit ${status}`)
}

if (process.platform !== 'win32') throw new Error('Windows only (Node 10 portable win-x64)')

if (!existsSync(join(NODE10_DIR, 'node.exe'))) {
  const base = `https://nodejs.org/dist/${VERSION}`
  const zip = Buffer.from(await (await fetch(`${base}/${ARCHIVE}.zip`)).arrayBuffer())
  const sums = await (await fetch(`${base}/SHASUMS256.txt`)).text()
  const expected = sums
    .split('\n')
    .find((line) => line.endsWith(` ${ARCHIVE}.zip`))
    ?.split(' ')[0]
  if (createHash('sha256').update(zip).digest('hex') !== expected) throw new Error(`${ARCHIVE}.zip: bad checksum`)
  const dir = join(DATA_DIR, 'old-app')
  mkdirSync(dir, { recursive: true })
  const zipPath = join(dir, `${ARCHIVE}.zip`)
  writeFileSync(zipPath, zip)
  run('tar', ['-xf', zipPath, '-C', dir], dir)
  rmSync(zipPath)
  renameSync(join(dir, ARCHIVE), NODE10_DIR)
}

const npm = join(NODE10_DIR, 'npm.cmd')
// npm.cmd needs a shell on Node >= 20 (CVE-2024-27980): run through cmd.
run('cmd', ['/c', npm, 'ci', '--no-audit', '--no-fund'], OLD_APP)
run('cmd', ['/c', npm, 'install', '--no-save', '--no-audit', '--no-fund', 'sapin@1.0.4'], OLD_APP)
rmSync(join(OLD_APP, 'node_modules/exceljs/node_modules/temp'), { recursive: true, force: true })
run('cmd', ['/c', npm, 'run', 'build'], OLD_APP)
process.stdout.write('old app built: pnpm dev:old\n')
