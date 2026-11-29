import { MongoClient } from 'mongodb'
import { describe, expect, it, vi } from 'vitest'
import { buildApp } from '../app'
import { testConfig } from '../testing/test-app'

describe('registerMongo', () => {
  it('fails at startup when the database is unreachable', async () => {
    const app = buildApp(testConfig({ mongoUrl: 'mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=300' }))
    await expect(app.ready()).rejects.toThrow()
    await app.close().catch(() => undefined)
  })

  it('disconnects when the app closes', async () => {
    const app = buildApp(testConfig())
    await app.ready()
    const close = vi.spyOn(MongoClient.prototype, 'close')
    await app.db.dropDatabase()
    await app.close()
    expect(close).toHaveBeenCalledOnce()
    close.mockRestore()
  })
})
