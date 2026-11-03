// Creates or upgrades the database: `node --env-file=.env server/dist/initdb.js` (`pnpm initdb` from the sources).
// Needs MONGO_URL and MONGO_DB only (see server/.env.example). Safe to run again: applied revisions are skipped.
import { MongoClient } from 'mongodb'
import { ConfigError, loadMongoConfig } from '../config'
import { runInitDb } from './initdb'

const log = (line: string) => void process.stdout.write(`${line}\n`)

/** The connection string without its credentials. */
const redact = (url: string) => url.replace(/\/\/[^@/]*@/, '//***@')

const start = async () => {
  const { mongoUrl, mongoDb } = loadMongoConfig(process.env)
  log(`database ${mongoDb} on ${redact(mongoUrl)}`)
  const client = new MongoClient(mongoUrl)
  try {
    await client.connect()
    await runInitDb(client.db(mongoDb), log)
    log('initdb complete')
  } finally {
    await client.close()
  }
}

start().catch((error: unknown) => {
  console.error(error instanceof ConfigError ? error.message : error)
  process.exitCode = 1
})
