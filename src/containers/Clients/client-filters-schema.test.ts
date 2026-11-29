import { describe, expect, it } from 'vitest'
import { clientFiltersSchema } from './client-filters-schema'

describe('clientFiltersSchema', () => {
  it('defaults to no search, not archived, first page', () => {
    expect(clientFiltersSchema.getDefault()).toEqual({ search: '', archived: false, page: 1 })
  })

  it('reads the URL values', () => {
    expect(clientFiltersSchema.validateSync({ search: 'abc', archived: 'true', page: '3' })).toEqual({
      search: 'abc',
      archived: true,
      page: 3,
    })
  })

  it('refuses a page below 1 or fractional, accepts a page above 1', () => {
    expect(() => clientFiltersSchema.validateSync({ page: 0 })).toThrow()
    expect(() => clientFiltersSchema.validateSync({ page: 1.5 })).toThrow()
    expect(clientFiltersSchema.validateSync({ page: 2 }).page).toBe(2)
  })
})
