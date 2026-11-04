import { join } from 'node:path'

/** The frontend built against the real API (`pnpm build:e2e:server`), served by each worker's server. */
export const SERVER_BUILD_DIR = join(import.meta.dirname, '..', '..', '..', 'dist-e2e-server')

/** Environment variable through which the global setup hands its `mongod` to the workers. */
export const E2E_MONGO_URL = 'KEEPTRACK_E2E_MONGO_URL'
