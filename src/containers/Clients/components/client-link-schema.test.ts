import '@src/i18n/yup-locale'
import type { Client } from '@src/types/client'
import { describe, expect, it } from 'vitest'
import { clientLinkSchema } from './client-link-schema'

describe('clientLinkSchema', () => {
  it('starts without a file and requires one', () => {
    expect(clientLinkSchema.getDefault()).toEqual({ client: null })
    expect(() => clientLinkSchema.validateSync({ client: null })).toThrow()
    expect(clientLinkSchema.isValidSync({ client: { id: 'c1' } as Client })).toBe(true)
  })
})
