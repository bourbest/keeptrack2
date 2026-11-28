declare const dateOnlyBrand: unique symbol

/**
 * A calendar day without time or time zone, `'YYYY-MM-DD'` (birth date, document date, report bounds…). Compared with
 * `===` and `<`, serialized as is. Timestamps (`createdOn`…) are `Date`s.
 */
export type DateOnly = string & { readonly [dateOnlyBrand]: true }

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (value: number, length = 2) => String(value).padStart(length, '0')

/** True for an existing day written `'YYYY-MM-DD'` (rejects `'2025-02-30'`). */
export const isDateOnly = (value: unknown): value is DateOnly => {
  if (typeof value !== 'string') return false
  const match = DATE_ONLY_PATTERN.exec(value)
  if (!match) return false
  const [year, month, day] = match.slice(1).map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  // A month or day overflow rolls into another month (or year), so the day itself need not be compared.
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1
}

export const parseDateOnly = (value: string): DateOnly => {
  if (!isDateOnly(value)) throw new RangeError(`Not a 'YYYY-MM-DD' day: ${value}`)
  return value
}

/** The day `date` falls on in the browser's time zone. */
export const toDateOnly = (date: Date): DateOnly =>
  `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` as DateOnly

/** Today in the browser's time zone. */
export const today = (): DateOnly => toDateOnly(new Date())

/** Local midnight of `day`, for date-fns formatting and date pickers. */
export const toLocalDate = (day: DateOnly): Date => {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

/**
 * Old server rule: a stored timestamp's day is its UTC date part (dates are written at UTC midnight), so the first 10
 * characters of its ISO string.
 */
export const dateOnlyFromIso = (iso: string): DateOnly => parseDateOnly(iso.slice(0, 10))

/** UTC midnight of `day`, as the old server stores days. */
export const dateOnlyToIso = (day: DateOnly): string => `${day}T00:00:00.000Z`

/** Last millisecond of `day` in UTC: an inclusive upper bound for the old server's `$lte` filters. */
export const dateOnlyToEndOfDayIso = (day: DateOnly): string => `${day}T23:59:59.999Z`
