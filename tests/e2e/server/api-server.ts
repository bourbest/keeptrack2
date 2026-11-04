import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { buildApp } from '../../../server/src/app'
import { loadConfig } from '../../../server/src/config'
import { E2E_MONGO_URL, SERVER_BUILD_DIR, workerDatabase } from './paths'
import { type SeededCollection, seedDocuments } from './seed-to-db'

/** The server of one Playwright worker: its own port, database and upload folder, on the run's `mongod`. */
export interface ApiServer {
  /** `http://127.0.0.1:<port>`: the frontend (`STATIC_DIR`) and the API. */
  url: string
  /**
   * Back to the mock's seed, once the previous test's calls are answered: every collection but `DbRevision` emptied
   * and refilled, uploaded contents removed.
   */
  reset: () => Promise<void>
  close: () => Promise<void>
}

/** A test secret: the sessions of every worker's server are signed with it (the setup project's cookie included). */
const JWT_SECRET = 'e2e-secret-e2e-secret-e2e-secret-e2e'

/** How long a reset waits for the calls still running: a closed page's last write would land after it. */
const PENDING_CALLS_TIMEOUT_MS = 5_000

/** Starts the server of the worker with this `parallelIndex`, on the database the global setup created for it. */
export const startApiServer = async (parallelIndex: number): Promise<ApiServer> => {
  const mongoUrl = process.env[E2E_MONGO_URL]
  if (!mongoUrl) throw new Error(`${E2E_MONGO_URL} unset: run the suite with playwright.server.config.ts`)
  const uploadRoot = await mkdtemp(join(tmpdir(), 'keeptrack-e2e-'))
  const config = loadConfig({
    MONGO_URL: mongoUrl,
    MONGO_DB: workerDatabase(parallelIndex),
    JWT_SECRET,
    // One sign-in per test that does not start from the setup's session, from the same IP.
    SIGN_IN_RATE_LIMIT: '0',
    UPLOAD_ROOT: uploadRoot,
    STATIC_DIR: SERVER_BUILD_DIR,
    LOG_LEVEL: 'warn',
  })
  const app = buildApp(config)
  // Calls received and not answered yet (an aborted one counts as done: nothing tells when its handler ends).
  const pendingCalls = new Set<unknown>()
  app.addHook('onRequest', (request, _reply, done) => {
    pendingCalls.add(request)
    done()
  })
  app.addHook('onResponse', (request, _reply, done) => {
    pendingCalls.delete(request)
    done()
  })
  app.addHook('onRequestAbort', (request, done) => {
    pendingCalls.delete(request)
    done()
  })
  const seed = await seedDocuments()
  const address = await app.listen({ host: '127.0.0.1', port: 0 })

  const reset = async () => {
    const deadline = Date.now() + PENDING_CALLS_TIMEOUT_MS
    while (pendingCalls.size && Date.now() < deadline) await sleep(10)
    await Promise.all(
      (Object.keys(seed) as SeededCollection[]).map(async (name) => {
        const collection = app.collections[name]
        await collection.deleteMany({})
        // insertMany adds nothing to documents that have their `_id`: the same objects serve every reset.
        if (seed[name].length) await collection.insertMany(seed[name] as never[])
      }),
    )
    await rm(join(uploadRoot, 'uploaded-files'), { recursive: true, force: true })
  }

  const close = async () => {
    await app.close()
    await rm(uploadRoot, { recursive: true, force: true })
  }

  return { url: address, reset, close }
}
