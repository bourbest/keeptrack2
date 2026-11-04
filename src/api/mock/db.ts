import type { MockDatabase } from './schema'

// The mock server's data: seeded once, then kept in localStorage so entries survive reloads and HMR.

/**
 * Bump the version when the seed or the schema changes. The E2E fixtures write a seed of their own under it (generated
 * once per worker), so that a test's page does not load faker.
 */
export const DB_STORAGE_KEY = 'keeptrack.mock-db.v8'

const read = (): MockDatabase | null => {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY)
    if (raw) return JSON.parse(raw) as MockDatabase
  } catch {
    // Unreadable: start over from the seed.
  }
  return null
}

/** The seed's module (faker, its French locale) loads only when no database is stored. */
const createSeed = async () => (await import('./seed/seed')).createSeed()

let db: MockDatabase | undefined

/** Loads the stored database, or seeds one. `startMockServer` awaits it before any handler runs. */
export const loadDb = async () => {
  db ??= read() ?? (await createSeed())
}

export const getDb = (): MockDatabase => {
  if (!db) throw new Error('Mock database not loaded: call loadDb() first')
  return db
}

/** Called after every write. */
export const persistDb = () => {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(getDb()))
  } catch (error) {
    console.warn('Mock database not persisted', error)
  }
}

export const resetDb = async () => {
  db = await createSeed()
  fileContents.clear()
  persistDb()
}

/** Uploaded contents, in memory only: after a reload, a placeholder file is served instead. */
export const fileContents = new Map<string, File>()

export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('')

export const nowIso = () => new Date().toISOString()
