import { describe, expect, it } from 'vitest'
import { accountFiltersSchema } from './account-filters-schema'

describe('accountFiltersSchema', () => {
  it('defaults to no search, not archived, first page', () => {
    expect(accountFiltersSchema.getDefault()).toEqual({ search: '', archived: false, page: 1 })
  })

  it('reads the URL values', () => {
    expect(accountFiltersSchema.validateSync({ search: 'abc', archived: 'true', page: '3' })).toEqual({
      search: 'abc',
      archived: true,
      page: 3,
    })
  })

  it('refuses a page below 1 or fractional, accepts a page above 1', () => {
    expect(() => accountFiltersSchema.validateSync({ page: 0 })).toThrow()
    expect(() => accountFiltersSchema.validateSync({ page: 1.5 })).toThrow()
    expect(accountFiltersSchema.validateSync({ page: 2 }).page).toBe(2)
  })
})
