import { execSync } from 'node:child_process'
import { startMongod } from '../../../server/src/testing/mongod'
import { E2E_MONGO_URL } from './paths'

/**
 * Server mode (playwright.server.config.ts): builds the frontend against the real API, then starts the run's `mongod`
 * (MongoDB 4.0, as the server's tests), handed to the workers by an environment variable. Each worker starts its own
 * server on it (fixtures.ts).
 */
export default async function globalSetup() {
  execSync('pnpm build:e2e:server', { stdio: 'inherit' })
  const mongod = await startMongod()
  process.env[E2E_MONGO_URL] = mongod.getUri()
  return async () => {
    await mongod.stop()
  }
}
