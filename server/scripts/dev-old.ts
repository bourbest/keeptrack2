// `pnpm dev:old`: the old app (../keeptrack/client, built in its dist-kt/) on http://127.0.0.1:5051, to compare with
// this one, on the dev mongod (started when none answers) and its own database `keeptrack_old` (`pnpm dev:restore`
// fills it with the same dump as the dev database). 127.0.0.1, not localhost: both apps name their cookie `KT-Auth`,
// cookies ignore the port, so each app keeps its session only on its own host. The old stack needs Node 10, portable in
// server/.dev-data/old-app/node/; install and build: `pnpm dev:old:build`.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { MongoClient } from 'mongodb'
import { startMongod } from '../src/testing/mongod'
import { DB_PATH, MONGO_PORT, OLD_MONGO_DB } from './dev-db'
import { NODE10_DIR, OLD_APP } from './dev-old-paths'

const NODE10 = join(NODE10_DIR, 'node.exe')
// 5051: this app's API takes 5050.
const PORT = 5051
const RUNNING_URL = `mongodb://127.0.0.1:${MONGO_PORT}/`

for (const [path, missing] of [
  [NODE10, 'Node 10 portable'],
  [join(OLD_APP, 'dist-kt/backend.js'), 'the old app build'],
] as const) {
  if (!existsSync(path)) {
    process.stderr.write(`${missing} not found (${path}): run pnpm dev:old:build\n`)
    process.exit(1)
  }
}

const isRunning = async () => {
  const client = new MongoClient(RUNNING_URL, { serverSelectionTimeoutMS: 1_000 })
  try {
    await client.connect()
    return true
  } catch {
    return false
  } finally {
    await client.close()
  }
}

const mongod = (await isRunning()) ? undefined : await startMongod({ dbPath: DB_PATH, port: MONGO_PORT })

// The old server reads dist-kt/config.json at startup (a copy of config/config.dev.json made by its build).
const configPath = join(OLD_APP, 'dist-kt/config.json')
const config = JSON.parse(readFileSync(configPath, 'utf8')) as Record<string, unknown>
writeFileSync(
  configPath,
  JSON.stringify(
    {
      ...config,
      port: PORT,
      apiEndpoint: `http://127.0.0.1:${PORT}/api`,
      db: { server: `mongodb://127.0.0.1:${MONGO_PORT}`, dbName: OLD_MONGO_DB },
    },
    null,
    2,
  ),
)
process.stdout.write(`old app: http://127.0.0.1:${PORT} (database ${OLD_MONGO_DB})\n`)

// Its cwd is client/: the old server resolves ./dist-kt/ from it.
const server = spawn(NODE10, ['dist-kt/backend.js'], { cwd: OLD_APP, stdio: 'inherit' })

let stopping = false
const stop = async () => {
  if (stopping) return
  stopping = true
  server.kill()
  await mongod?.stop({ doCleanup: false })
  process.exit(0)
}
process.on('SIGINT', () => void stop())
process.on('SIGTERM', () => void stop())
server.on('exit', () => void stop())
