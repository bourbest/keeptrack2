import { describe, expect, it } from 'vitest'
import { buildApp } from '../app'
import { testConfig } from '../testing/test-app'

describe('registerMongo', () => {
  it('fails at startup when the database is unreachable', async () => {
    const app = buildApp(testConfig({ mongoUrl: 'mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=300' }))
    await expect(app.ready()).rejects.toThrow()
    await app.close().catch(() => undefined)
  })
})
