import { MongoMemoryServer } from 'mongodb-memory-server-core'

/**
 * Production runs MongoDB 4.0.4: tests and the dev backend run the last 4.0 patch. The binary is downloaded once into
 * mongodb-memory-server's global cache (`~/.cache/mongodb-binaries`), shared by every checkout.
 */
export const MONGOD_VERSION = '4.0.28'

export interface MongodOptions {
  /** Persistent data folder (dev backend); a temporary one otherwise. */
  dbPath?: string
  port?: number
}

/** Starts a standalone `mongod` (no replica set, like production). Stop it with `stop({ doCleanup: !dbPath })`. */
export const startMongod = ({ dbPath, port }: MongodOptions = {}) =>
  MongoMemoryServer.create({
    binary: { version: MONGOD_VERSION },
    instance: { dbPath, port, storageEngine: 'wiredTiger' },
  })
