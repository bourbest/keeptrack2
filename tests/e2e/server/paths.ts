import { join } from 'node:path'

/** The E2E build of the frontend (`pnpm build:e2e`), served by each worker's server. */
export const E2E_BUILD_DIR = join(import.meta.dirname, '..', '..', '..', 'dist-e2e')

/** Environment variable through which the global setup hands its `mongod` to the workers. */
export const E2E_MONGO_URL = 'KEEPTRACK_E2E_MONGO_URL'

/**
 * The database of the worker with this `parallelIndex` (0 to `workers - 1`): created by the global setup, held by one
 * worker at a time (a worker restarted after a failure takes over its predecessor's).
 */
export const workerDatabase = (parallelIndex: number) => `keeptrack_e2e_${parallelIndex}`
