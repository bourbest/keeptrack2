// `pnpm dev:server`: the API in watch mode on a local mongod (MongoDB 4.0, as production) whose data persists in
// server/.dev-data/ (git-ignored), brought up to date by initdb first; a new database then gets the fictitious seed
// (`admin` / `ok`, see dev-db.ts; back to it: `pnpm dev:reset`). No Mongo install needed. `pnpm dev` runs it with Vite.
// `--local-db` (`pnpm run:withdb`): no mongod of its own, the old app's dev database instead (its config.dev.json:
// mongodb://localhost:27017, `keeptrack_dev`; initdb upgrades it, never seeded), with the old app's dev uploads
// (`npm run kt` served `client/dist-kt/`) when the old repo sits next to this one.
// Environment variables already set win over these defaults (`LOG_LEVEL=debug pnpm dev:server`).
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MongoClient } from 'mongodb'
import pretty from 'pino-pretty'
import { runInitDb } from '../src/initdb/initdb'
import { startMongod } from '../src/testing/mongod'
import { DB_PATH, MONGO_DB, MONGO_PORT, seedDevDb, UPLOAD_ROOT } from './dev-db'

const localDb = process.argv.includes('--local-db')
const oldUploadRoot = join(import.meta.dirname, '../../../keeptrack/client/dist-kt/public')

mkdirSync(UPLOAD_ROOT, { recursive: true })

let mongod: Awaited<ReturnType<typeof startMongod>> | undefined
if (!localDb) {
  mkdirSync(DB_PATH, { recursive: true })
  mongod = await startMongod({ dbPath: DB_PATH, port: MONGO_PORT })
  process.stdout.write(`mongod ${mongod.getUri()} (data: ${DB_PATH})\n`)
}

const env = {
  MONGO_URL: mongod?.getUri() ?? 'mongodb://localhost:27017',
  MONGO_DB: localDb ? 'keeptrack_dev' : MONGO_DB,
  // Per launch: a restart of this script signs everyone out, a watch restart does not.
  JWT_SECRET: randomBytes(32).toString('hex'),
  UPLOAD_ROOT: localDb && existsSync(oldUploadRoot) ? oldUploadRoot : UPLOAD_ROOT,
  LOG_LEVEL: 'debug',
  ...process.env,
}
if (localDb) process.stdout.write(`database ${env.MONGO_URL} / ${env.MONGO_DB}, files ${env.UPLOAD_ROOT}\n`)

const client = new MongoClient(env.MONGO_URL)
try {
  const db = client.db(env.MONGO_DB)
  const applied = await runInitDb(db, (line) => void process.stdout.write(`initdb: ${line}\n`))
  // Revision 1 (createdb) applied now: a new database. Only the dev mongod's: any other database is left as is.
  if (applied.includes(1) && env.MONGO_URL !== mongod?.getUri()) {
    process.stdout.write(`seed skipped: MONGO_URL is not the dev mongod\n`)
  } else if (applied.includes(1)) {
    await seedDevDb(db)
    process.stdout.write('seed loaded\n')
  }
} finally {
  await client.close()
}

const server = spawn(
  process.execPath,
  [fileURLToPath(import.meta.resolve('tsx/cli')), 'watch', '--clear-screen=false', 'src/main.ts'],
  { cwd: join(import.meta.dirname, '..'), stdio: ['inherit', 'pipe', 'inherit'], env },
)
server.stdout.pipe(pretty({ translateTime: 'HH:MM:ss', ignore: 'pid,hostname' }))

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
