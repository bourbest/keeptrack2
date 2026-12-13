// Loads the fictitious seed into a test deployment's database (deploy/azure/seed.ps1), then
// replaces every account's password (the seed's `ok`) with a random one, printed once. MONGO_URL and MONGO_DB from the
// environment. Refused when the database already has accounts, unless `--force` (its data is then replaced).
import { randomBytes } from 'node:crypto'
import { MongoClient } from 'mongodb'
import { passwordFields } from '../src/auth/passwords'
import { loadMongoConfig } from '../src/config'
import { collectionsOf } from '../src/db/collections'
import { runInitDb } from '../src/initdb/initdb'
import { createSeed, loadSeed } from '../src/testing/seed/seed'

const { mongoUrl, mongoDb } = loadMongoConfig(process.env)
const client = new MongoClient(mongoUrl)

try {
  const db = client.db(mongoDb)
  const collections = collectionsOf(db)
  if (!process.argv.includes('--force') && (await collections.userAccounts.countDocuments()) > 0) {
    process.stderr.write(`refused: ${mongoDb} already has accounts (--force replaces its data)\n`)
    process.exitCode = 1
  } else {
    await runInitDb(db, (line) => void process.stdout.write(`initdb: ${line}\n`))
    await loadSeed(collections, await createSeed())
    const password = randomBytes(12).toString('base64url')
    await collections.userAccounts.updateMany({}, { $set: await passwordFields(password) })
    const usernames = await collections.userAccounts.distinct('username', { isArchived: false })
    process.stdout.write(`seed loaded; accounts ${usernames.join(', ')}; password of every account: ${password}\n`)
  }
} finally {
  await client.close()
}
