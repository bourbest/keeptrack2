import { describe, expect, it } from 'vitest'
import { FROM_MD, FROM_SM, PHONE_ONLY } from './table-cell-display'

describe('table cell display', () => {
  it('shows a column from its breakpoint up', () => {
    expect(FROM_SM).toEqual({ display: { xs: 'none', sm: 'table-cell' } })
    expect(FROM_MD).toEqual({ display: { xs: 'none', md: 'table-cell' } })
  })

  it('shows a phone-only column below the sm breakpoint', () => {
    expect(PHONE_ONLY).toEqual({ display: { xs: 'table-cell', sm: 'none' } })
  })
})
