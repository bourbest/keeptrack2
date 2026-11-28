// `pnpm dev:reset`: puts the dev database back to the fictitious seed (dev-db.ts), uploaded contents removed. On the
// mongod of a running `pnpm dev:server`, or on one started for the reset if none answers. Sessions stay valid: the
// seed's accounts keep their ids and have no `passwordChangedOn`.
import { mkdirSync } from 'node:fs'
import { MongoClient } from 'mongodb'
import { runInitDb } from '../src/initdb/initdb'
import { startMongod } from '../src/testing/mongod'
import { DB_PATH, MONGO_DB, MONGO_PORT, seedDevDb } from './dev-db'

const RUNNING_URL = `mongodb://127.0.0.1:${MONGO_PORT}/`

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

const running = await isRunning()
if (!running) mkdirSync(DB_PATH, { recursive: true })
const mongod = running ? undefined : await startMongod({ dbPath: DB_PATH, port: MONGO_PORT })
const client = new MongoClient(mongod?.getUri() ?? RUNNING_URL)
try {
  const db = client.db(MONGO_DB)
  await runInitDb(db, (line) => void process.stdout.write(`initdb: ${line}\n`))
  await seedDevDb(db)
  process.stdout.write(`seed loaded (${running ? 'running dev server' : DB_PATH})\n`)
} finally {
  await client.close()
  await mongod?.stop({ doCleanup: false })
}
