// The old app next to this repo (`pnpm dev:old`, `pnpm dev:old:build`) and the Node 10 its stack needs.
import { join } from 'node:path'
import { DATA_DIR } from './dev-db'

export const OLD_APP = join(import.meta.dirname, '../../../keeptrack/client')
export const NODE10_DIR = join(DATA_DIR, 'old-app/node')
