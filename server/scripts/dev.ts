// `pnpm dev:server`: the API in watch mode on a local mongod (MongoDB 4.0, as production) whose data persists in
// server/.dev-data/ (git-ignored), brought up to date by initdb first (`admin` / `admin`). No Mongo install needed.
// Pair it with `pnpm dev:backend` (Vite proxying to it).
// Environment variables already set win over these defaults (`LOG_LEVEL=debug pnpm dev:server`).
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MongoClient } from 'mongodb'
import pretty from 'pino-pretty'
import { runInitDb } from '../src/initdb/initdb'
import { startMongod } from '../src/testing/mongod'

const MONGO_PORT = 27018

const root = join(import.meta.dirname, '..')
const data = join(root, '.dev-data')
const dbPath = join(data, 'db')
// UPLOAD_ROOT replaces the `/public` of the stored uris: files land in public/uploaded-files/.
const uploadRoot = join(data, 'public')
mkdirSync(dbPath, { recursive: true })
mkdirSync(uploadRoot, { recursive: true })

const mongod = await startMongod({ dbPath, port: MONGO_PORT })
process.stdout.write(`mongod ${mongod.getUri()} (data: ${dbPath})\n`)

const env = {
  MONGO_URL: mongod.getUri(),
  MONGO_DB: 'keeptrack',
  // Per launch: a restart of this script signs everyone out, a watch restart does not.
  JWT_SECRET: randomBytes(32).toString('hex'),
  UPLOAD_ROOT: uploadRoot,
  LOG_LEVEL: 'debug',
  ...process.env,
}

const client = new MongoClient(env.MONGO_URL)
try {
  await runInitDb(client.db(env.MONGO_DB), (line) => void process.stdout.write(`initdb: ${line}\n`))
} finally {
  await client.close()
}

const server = spawn(
  process.execPath,
  [fileURLToPath(import.meta.resolve('tsx/cli')), 'watch', '--clear-screen=false', 'src/main.ts'],
  { cwd: root, stdio: ['inherit', 'pipe', 'inherit'], env },
)
server.stdout.pipe(pretty({ translateTime: 'HH:MM:ss', ignore: 'pid,hostname' }))

let stopping = false
const stop = async () => {
  if (stopping) return
  stopping = true
  server.kill()
  await mongod.stop({ doCleanup: false })
  process.exit(0)
}
process.on('SIGINT', () => void stop())
process.on('SIGTERM', () => void stop())
server.on('exit', () => void stop())
