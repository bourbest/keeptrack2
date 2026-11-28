import { join } from 'node:path'

/** The signed-in `storageState` written by the `setup` project: the app's session (its user, the `KT-Auth` cookie), language. */
export const AUTH_FILE = join(import.meta.dirname, '.auth', 'admin.json')
