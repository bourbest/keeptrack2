import '@src/i18n/yup-locale'
import { parseDateOnly } from '@src/types/date-only'
import { describe, expect, it } from 'vitest'
import { filesSchema } from './files-schema'

const row = (overrides: object = {}) => ({
  key: 'k1',
  name: 'scan.pdf',
  documentDate: parseDateOnly('2026-03-01'),
  ...overrides,
})

describe('filesSchema', () => {
  it('defaults to no file, and a new row to empty values', () => {
    expect(filesSchema.getDefault()).toEqual({ files: [] })
    expect(filesSchema.cast({ files: [{}] }, { assert: false }).files).toEqual([
      { key: '', name: '', documentDate: null },
    ])
  })

  it('accepts a complete row', () => {
    expect(filesSchema.isValidSync({ files: [row()] })).toBe(true)
  })

  it('requires the key, the name and the day', () => {
    expect(filesSchema.isValidSync({ files: [row({ key: '' })] })).toBe(false)
    expect(filesSchema.isValidSync({ files: [row({ name: '  ' })] })).toBe(false)
    expect(filesSchema.isValidSync({ files: [row({ documentDate: null })] })).toBe(false)
  })

  it('trims the name and limits it to 255 characters', () => {
    expect(filesSchema.cast({ files: [row({ name: ' a.pdf ' })] }).files[0].name).toBe('a.pdf')
    expect(filesSchema.isValidSync({ files: [row({ name: 'a'.repeat(255) })] })).toBe(true)
    expect(filesSchema.isValidSync({ files: [row({ name: 'a'.repeat(256) })] })).toBe(false)
  })

  it('refuses a day that is not a date-only value', () => {
    expect(filesSchema.isValidSync({ files: [row({ documentDate: 'tomorrow' })] })).toBe(false)
  })
})
