import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { type Db, MongoClient } from 'mongodb'
import { afterAll, beforeAll, inject } from 'vitest'
import { type App, buildApp } from '../app'
import { type Collections, collectionsOf } from '../db/collections'
import type { Config } from '../config'

/** A database of its own, on the run's mongod. */
const testDbName = () => `kt_test_${randomUUID().slice(0, 8)}`

export const testConfig = (overrides: Partial<Config> = {}): Config => ({
  port: 0,
  mongoUrl: inject('mongoUri'),
  mongoDb: testDbName(),
  jwtSecret: 'test-secret-test-secret-test-secret',
  sessionHours: 24,
  recheckMinutes: 5,
  httpsOnly: false,
  trustProxy: 0,
  signInRateLimit: 10,
  uploadRoot: tmpdir(),
  staticDir: undefined,
  maxUploadMb: 25,
  logLevel: 'silent',
  ...overrides,
})

/** An app on its own database for the test file (`inject()` requests); the database is dropped afterwards. */
export const setupTestApp = (overrides?: Partial<Config>) => {
  let app: App | undefined
  beforeAll(async () => {
    app = buildApp(testConfig(overrides))
    await app.ready()
  })
  afterAll(async () => {
    await app?.db.dropDatabase()
    await app?.close()
  })
  return () => app!
}

/** A database of its own for the test file, without an app; dropped afterwards. */
export const setupTestDb = () => {
  const client = new MongoClient(inject('mongoUri'))
  const db = client.db(testDbName())
  beforeAll(async () => {
    await client.connect()
  })
  afterAll(async () => {
    await db.dropDatabase()
    await client.close()
  })
  return { db, collections: collectionsOf(db) } satisfies { db: Db; collections: Collections }
}
