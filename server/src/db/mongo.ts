import type { FastifyInstance } from 'fastify'
import { type CollationOptions, type Db, MongoClient } from 'mongodb'
import { type Collections, collectionsOf } from './collections'

/** Name searches and sorts, as the old server: French, case insensitive (strength 2 still tells accents apart). */
export const FR_COLLATION: CollationOptions = { locale: 'fr', strength: 2 }

declare module 'fastify' {
  interface FastifyInstance {
    db: Db
    collections: Collections
  }
}

/**
 * Decorates the app with the database (`app.db`, `app.collections`). Production is a MongoDB 4.0 standalone: no
 * transactions, nothing that needs 4.2+. Connects when the app gets ready (fails fast), disconnects when it closes.
 */
export const registerMongo = (app: FastifyInstance, { url, dbName }: { url: string; dbName: string }) => {
  const client = new MongoClient(url)
  const db = client.db(dbName)
  app.decorate('db', db)
  app.decorate('collections', collectionsOf(db))
  app.addHook('onReady', async () => {
    await client.connect()
  })
  app.addHook('onClose', async () => {
    await client.close()
  })
}
