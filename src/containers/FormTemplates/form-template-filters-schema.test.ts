import { describe, expect, it } from 'vitest'
import { formTemplateFiltersSchema } from './form-template-filters-schema'

describe('formTemplateFiltersSchema', () => {
  it('defaults to no search, not archived, first page', () => {
    expect(formTemplateFiltersSchema.getDefault()).toEqual({ search: '', archived: false, page: 1 })
  })

  it('reads the URL values', () => {
    expect(formTemplateFiltersSchema.validateSync({ search: 'abc', archived: 'true', page: '3' })).toEqual({
      search: 'abc',
      archived: true,
      page: 3,
    })
  })

  it('refuses a page below 1 or fractional, accepts a page above 1', () => {
    expect(() => formTemplateFiltersSchema.validateSync({ page: 0 })).toThrow()
    expect(() => formTemplateFiltersSchema.validateSync({ page: 1.5 })).toThrow()
    expect(formTemplateFiltersSchema.validateSync({ page: 2 }).page).toBe(2)
  })
})
