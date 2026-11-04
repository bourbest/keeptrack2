import { execSync } from 'node:child_process'
import type { FullConfig } from '@playwright/test'
import { MongoClient } from 'mongodb'
import { runInitDb } from '../../../server/src/initdb/initdb'
import { startMongod } from '../../../server/src/testing/mongod'
import { E2E_MONGO_URL, workerDatabase } from './paths'

/**
 * Server mode (playwright.server.config.ts): builds the frontend against the real API, starts the run's `mongod`
 * (MongoDB 4.0, as the server's tests), handed to the workers by an environment variable, and creates every worker's
 * database (initdb: indexes, revisions) before the first test: run by each worker as it starts, the index builds of
 * the others slowed the first tests past their assertions' 5 s. Each worker starts its own server on it (fixtures.ts).
 */
export default async function globalSetup(config: FullConfig) {
  execSync('pnpm build:e2e:server', { stdio: 'inherit' })
  const mongod = await startMongod()
  const uri = mongod.getUri()
  try {
    const client = await MongoClient.connect(uri)
    try {
      const indexes = Array.from({ length: config.workers }, (_, index) => index)
      await Promise.all(indexes.map((index) => runInitDb(client.db(workerDatabase(index)))))
    } finally {
      await client.close()
    }
  } catch (error) {
    // No teardown runs when the global setup fails: mongod would outlive the run.
    await mongod.stop()
    throw error
  }
  process.env[E2E_MONGO_URL] = uri
  return async () => {
    await mongod.stop()
  }
}
