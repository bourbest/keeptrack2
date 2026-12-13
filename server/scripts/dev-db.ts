// The dev database (`pnpm dev:server`, `pnpm dev:reset`): a local mongod (MongoDB 4.0, as production) whose data
// persists in server/.dev-data/ (git-ignored).
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { Db } from 'mongodb'
import { collectionsOf } from '../src/db/collections'
import { createSeed, loadSeed } from '../src/testing/seed/seed'

export const MONGO_PORT = 27018
export const MONGO_DB = 'keeptrack'

const root = join(import.meta.dirname, '..')
export const DATA_DIR = join(root, '.dev-data')
export const DB_PATH = join(DATA_DIR, 'db')
/** UPLOAD_ROOT replaces the `/public` of the stored uris: files land in public/uploaded-files/. */
export const UPLOAD_ROOT = join(DATA_DIR, 'public')

/** Replaces the data with the fictitious seed (accounts `admin`, `intervenant`… password `ok`), uploads removed. */
export const seedDevDb = async (db: Db) => {
  await loadSeed(collectionsOf(db), await createSeed())
  await rm(join(UPLOAD_ROOT, 'uploaded-files'), { recursive: true, force: true })
}

/** The old app's database (`pnpm dev:old`), on the same mongod: `pnpm dev:restore` fills it with the same dump. */
export const OLD_MONGO_DB = 'keeptrack_old'
