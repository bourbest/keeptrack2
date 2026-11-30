import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  dateOnlyFromIso,
  dateOnlyToEndOfDayIso,
  dateOnlyToIso,
  isDateOnly,
  parseDateOnly,
  toDateOnly,
  today,
  toLocalDate,
} from './date-only'

describe('DateOnly', () => {
  afterEach(() => vi.useRealTimers())

  it('accepts existing days only', () => {
    expect(isDateOnly('2024-02-29')).toBe(true)
    expect(isDateOnly('2025-02-29')).toBe(false)
    expect(isDateOnly('2024-2-1')).toBe(false)
    expect(isDateOnly('x2024-02-01')).toBe(false)
    expect(isDateOnly('2024-13-01')).toBe(false)
    expect(isDateOnly('2024-00-10')).toBe(false)
    expect(isDateOnly('2024-01-00')).toBe(false)
    expect(isDateOnly('2024-04-31')).toBe(false)
    // Date.UTC maps the years 0-99 to 19xx.
    expect(isDateOnly('0050-01-01')).toBe(false)
    expect(isDateOnly('2024-02-01T00:00:00.000Z')).toBe(false)
    for (const value of [null, undefined, 20240201, ['2024-02-01'], new Date(0)]) expect(isDateOnly(value)).toBe(false)
    expect(() => parseDateOnly('nope')).toThrow(new RangeError("Not a 'YYYY-MM-DD' day: nope"))
  })

  it('takes the local day of a Date, and back to local midnight', () => {
    const lateEvening = new Date(2024, 2, 1, 23, 30)
    expect(toDateOnly(lateEvening)).toBe('2024-03-01')
    expect(toLocalDate(parseDateOnly('2024-03-01'))).toEqual(new Date(2024, 2, 1))
  })

  it('gives today in the local time zone', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2024, 2, 1, 23, 30))
    expect(today()).toBe('2024-03-01')
  })

  it('reads a stored timestamp as its UTC day and writes UTC midnight', () => {
    expect(dateOnlyFromIso('2024-03-01T23:59:00.000Z')).toBe('2024-03-01')
    expect(dateOnlyToIso(parseDateOnly('2024-03-01'))).toBe('2024-03-01T00:00:00.000Z')
    expect(dateOnlyToEndOfDayIso(parseDateOnly('2024-03-01'))).toBe('2024-03-01T23:59:59.999Z')
  })
})
