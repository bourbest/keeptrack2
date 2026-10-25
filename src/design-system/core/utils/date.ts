import { format, parseISO, setHours, setMilliseconds, setMinutes, setSeconds } from '../date'

/**
 * Normalizes the date and time.
 * The day remains consistent across time zones, with the final result always representing 8:00 PM UTC.
 *
 * This ensures the date is timezone-agnostic, preventing shifts caused by different user time zones.
 * - Sets the time to 8:00 PM local time.
 * - Adjusts by the local timezone offset to align with UTC.
 *
 * @deprecated Use `DateOnly` from `@ds/core/date` instead. This helper pins a
 * calendar day to 8:00 PM UTC so it survives a timestamp round-trip without
 * shifting a day; `DateOnly` represents a calendar day directly and serializes
 * as a bare `YYYY-MM-DD` string (the wire format our C# `DateOnly` reads), so
 * there is no time-of-day to shift in the first place. Replace
 * `normalizeDateTime(x)` with `new DateOnly(x)` / `DateOnly.fromDate(x)`.
 */
export const normalizeDateTime = (dateInput: string | Date): Date => {
  const date = typeof dateInput === 'string' ? parseISO(dateInput) : dateInput
  const localOffset = new Date().getTimezoneOffset()
  const dateWith8PM = setMilliseconds(setSeconds(setMinutes(setHours(date, 20), 0), 0), 0)
  dateWith8PM.setMinutes(dateWith8PM.getMinutes() - localOffset)
  return dateWith8PM
}

type ConditionalDateFormatParam = Date | string | null | undefined

type ConditionalDateFormatResult<T> = T extends null | undefined ? string | null : string

/**
 * Format localized date and time e.g. 2023-10-01, 12:00 AM
 */
export const formatDateTime = <T extends ConditionalDateFormatParam>(date: T): ConditionalDateFormatResult<T> => {
  if (!date) return null as ConditionalDateFormatResult<T>
  if (typeof date === 'string') {
    return format(parseISO(date), 'yyyy-MM-dd, hh:mm aaaa')
  }
  return format(date, 'yyyy-MM-dd, hh:mm aaaa')
}

/**
 * Format localized date e.g. 2023-10-01
 */
export const formatDate = <T extends ConditionalDateFormatParam>(date: T): ConditionalDateFormatResult<T> => {
  if (!date) return null as ConditionalDateFormatResult<T>
  if (typeof date === 'string') {
    return format(parseISO(date), 'yyyy-MM-dd')
  }
  return format(date, 'yyyy-MM-dd')
}

export const formatTime = <T extends ConditionalDateFormatParam>(date: T): ConditionalDateFormatResult<T> => {
  if (!date) return null as ConditionalDateFormatResult<T>
  if (typeof date === 'string') {
    return format(parseISO(date), 'KK:mm aaaa')
  }
  return format(date, 'KK:mm aaaa')
}

export const formatIsoDate = <T extends ConditionalDateFormatParam>(date: T): ConditionalDateFormatResult<T> => {
  if (!date) return null as ConditionalDateFormatResult<T>
  if (typeof date === 'string') {
    return format(parseISO(date), 'yyyy-MM-dd')
  }
  return format(date, 'yyyy-MM-dd')
}

export const formatUtcIsoDateTime = (date: Date) => {
  return date.toISOString()
}
