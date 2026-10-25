import type { MockDatabase } from './schema'
import { createSeed } from './seed/seed'

// The mock server's data: seeded once, then kept in localStorage so entries survive reloads and HMR. Bump the version
// when the seed or the schema changes.
const DB_STORAGE_KEY = 'keeptrack.mock-db.v4'

const load = (): MockDatabase => {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY)
    if (raw) return JSON.parse(raw) as MockDatabase
  } catch {
    // Unreadable: start over from the seed.
  }
  return createSeed()
}

let db: MockDatabase | undefined

export const getDb = (): MockDatabase => (db ??= load())

/** Called after every write. */
export const persistDb = () => {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(getDb()))
  } catch (error) {
    console.warn('Mock database not persisted', error)
  }
}

export const resetDb = () => {
  db = createSeed()
  fileContents.clear()
  persistDb()
}

/** Uploaded contents, in memory only: after a reload, a placeholder file is served instead. */
export const fileContents = new Map<string, File>()

export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('')

export const nowIso = () => new Date().toISOString()
