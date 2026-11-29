import '@src/i18n/yup-locale'
import type { Client } from '@src/types/client'
import { describe, expect, it } from 'vitest'
import { blockFileSchema } from './block-file-schema'

describe('blockFileSchema', () => {
  it('starts without a file and requires one', () => {
    expect(blockFileSchema.getDefault()).toEqual({ client: null })
    expect(() => blockFileSchema.validateSync({ client: null })).toThrow()
    expect(blockFileSchema.isValidSync({ client: { id: 'c1' } as Client })).toBe(true)
  })
})
