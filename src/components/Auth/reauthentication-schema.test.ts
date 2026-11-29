import { describe, expect, it } from 'vitest'
import { reauthenticationSchema } from './reauthentication-schema'

describe('reauthentication schema', () => {
  it('starts with an empty password', () => {
    expect(reauthenticationSchema.getDefault()).toEqual({ password: '' })
  })

  it('requires a password', async () => {
    await expect(reauthenticationSchema.validate({ password: '' })).rejects.toThrow()
  })

  it('accepts up to 100 characters', async () => {
    await expect(reauthenticationSchema.validate({ password: 'a'.repeat(100) })).resolves.toBeDefined()
    await expect(reauthenticationSchema.validate({ password: 'a'.repeat(101) })).rejects.toThrow()
  })
})
