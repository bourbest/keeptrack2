// `pnpm dev:restore <dump folder>`: replaces the dev database and the old app's (`keeptrack_old`, `pnpm dev:old`,
// dev-db.ts) with a `mongodump` of the old app (the folder holding the `<Collection>.bson` + `.metadata.json` files, or
// its parent with one database folder), indexes included, then this initdb upgrades both, then the seed's `admin` account (password `ok`, accounts.ts) is added; an `admin` of the
// dump is kept, its password set to `ok`. No mongorestore needed. Same mongod rules as dev-reset.ts. Uploaded contents
// are not part of a dump: files referenced by UploadedFile stay missing. Back to the seed: `pnpm dev:reset`.
import { mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { BSON, type Db, type Document, MongoClient } from 'mongodb'
import { passwordFields } from '../src/auth/passwords'
import { codecs } from '../src/db/codecs'
import { runInitDb } from '../src/initdb/initdb'
import { ADMIN_ID, seedAccounts } from '../src/testing/seed/accounts'
import { startMongod } from '../src/testing/mongod'
import { DB_PATH, MONGO_DB, MONGO_PORT, OLD_MONGO_DB } from './dev-db'

const RUNNING_URL = `mongodb://127.0.0.1:${MONGO_PORT}/`
const BATCH = 1_000

const dumpDir = (arg: string | undefined) => {
  if (!arg) throw new Error('usage: pnpm dev:restore <dump folder>')
  const dir = resolve(process.cwd(), arg)
  if (readdirSync(dir).some((name) => name.endsWith('.bson'))) return dir
  const dbs = readdirSync(dir).filter((name) => statSync(join(dir, name)).isDirectory())
  if (dbs.length !== 1) throw new Error(`${dir}: no .bson file and not exactly one database folder`)
  return join(dir, dbs[0])
}

/** The documents of a .bson file: concatenated BSON documents, each prefixed by its int32 size. */
const readBson = (path: string) => {
  const buffer = readFileSync(path)
  const docs: Document[] = []
  for (let offset = 0; offset < buffer.length;) {
    const size = buffer.readInt32LE(offset)
    // Values kept as stored (Int32 / Long / Double, regexes) so they are written back with their BSON types.
    docs.push(BSON.deserialize(buffer.subarray(offset, offset + size), { promoteValues: false, bsonRegExp: true }))
    offset += size
  }
  return docs
}

interface IndexSpec {
  key: Document
  name: string
  v?: number
  ns?: string
  [option: string]: unknown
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

const samePath = (a: string, b: string) => {
  const normalized = (path: string) => (process.platform === 'win32' ? resolve(path).toLowerCase() : resolve(path))
  return normalized(a) === normalized(b)
}

const restore = async (db: Db, dir: string) => {
  await db.dropDatabase()
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.bson'))) {
    const name = file.slice(0, -'.bson'.length)
    const collection = await db.createCollection(name)
    const docs = readBson(join(dir, file))
    for (let i = 0; i < docs.length; i += BATCH) {
      await collection.insertMany(docs.slice(i, i + BATCH), { ordered: true })
    }
    const metadata = join(dir, `${name}.metadata.json`)
    const indexes = (
      BSON.EJSON.parse(readFileSync(metadata, 'utf8'), { relaxed: false }) as { indexes?: IndexSpec[] }
    ).indexes?.filter((index) => index.name !== '_id_')
    if (indexes?.length) {
      await collection.createIndexes(indexes.map(({ v: _v, ns: _ns, ...index }) => index))
    }
    process.stdout.write(`${name}: ${docs.length} documents, ${indexes?.length ?? 0} indexes\n`)
  }
  await runInitDb(db, (line) => void process.stdout.write(`initdb: ${line}\n`))
  const { password, ...admin } = seedAccounts.find((account) => account.id === ADMIN_ID)!
  const accounts = db.collection('UserAccount')
  // No `passwordChangedOn`, as the seed's accounts.
  const { passwordHash } = await passwordFields(password)
  // The dump's own `admin` is kept (its _id is referenced): only its password becomes the seed's.
  const { matchedCount } = await accounts.updateOne(
    { username: admin.username },
    { $set: { passwordHash }, $unset: { passwordChangedOn: '' } },
  )
  if (!matchedCount) await accounts.insertOne({ ...codecs.userAccounts.toDb(admin), passwordHash })
  process.stdout.write(
    `account '${admin.username}' ${matchedCount ? 'kept, password' : 'added from the seed, password'} '${password}'\n`,
  )
}

const dir = dumpDir(process.argv[2])
const running = await isRunning()
if (!running) mkdirSync(DB_PATH, { recursive: true })
const mongod = running ? undefined : await startMongod({ dbPath: DB_PATH, port: MONGO_PORT })
const client = new MongoClient(mongod?.getUri() ?? RUNNING_URL)

try {
  const { parsed } = (await client.db('admin').command({ getCmdLineOpts: 1 })) as {
    parsed?: { storage?: { dbPath?: string } }
  }
  const dbPath = parsed?.storage?.dbPath
  if (!dbPath || !samePath(dbPath, DB_PATH)) {
    process.stderr.write(
      `refused: the mongod on port ${MONGO_PORT} uses ${dbPath ?? 'an unknown folder'}, not ${DB_PATH}\n`,
    )
    process.exitCode = 1
  } else {
    for (const name of [MONGO_DB, OLD_MONGO_DB]) {
      process.stdout.write(`--- ${name}
`)
      await restore(client.db(name), dir)
    }
    process.stdout.write(`restored ${dir} (${running ? 'running dev server' : DB_PATH})\n`)
  }
} finally {
  await client.close()
  await mongod?.stop({ doCleanup: false })
}
