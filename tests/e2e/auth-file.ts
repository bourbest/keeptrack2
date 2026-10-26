import { join } from 'node:path'

/** The signed-in `storageState` written by the `setup` project: mock and app sessions, language; no mock database. */
export const AUTH_FILE = join(import.meta.dirname, '.auth', 'admin.json')
