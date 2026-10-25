import type { Page, PageRequest, Passthrough } from '@src/types/common'
import { dateOnlyFromIso, isDateOnly, type DateOnly } from '@src/types/date-only'
import type { FieldValues } from '@src/types/field-value'

// Helpers shared by the API modules' DTO conversions. The DTO types themselves stay private to each module.

/** A stored document of the old server: `id` (converted from Mongo's `_id` by the server) plus any attribute. */
export type DtoRecord = Record<string, unknown>

/** `{ totalCount, entities }`, the old server's list envelope. */
export interface PageDto<T> {
  totalCount: number
  entities: T[]
}

/** Query parameters of a paginated list, sorted by full name (the only sort the old server accepts on its lists). */
export const pageQuery = ({ page, pageSize, sortDirection = 'asc' }: PageRequest) => ({
  page,
  limit: pageSize,
  sortby: 'fullname',
  sortdirection: sortDirection,
})

/** Lists the old server returns without pagination when no `limit` is given: all of them. */
export const toItems = <T, R>({ entities }: PageDto<T>, convert: (dto: T) => R): R[] => entities.map(convert)

export const toPage = <T, R>({ totalCount, entities }: PageDto<T>, convert: (dto: T) => R): Page<R> => ({
  totalCount,
  items: entities.map(convert),
})

/**
 * The attributes of `dto` not in `known`, kept to be sent back unchanged (see `Passthrough`). Keys starting with `#` are
 * reserved for data a converter stashes itself (nodes it does not model…): `withoutReserved` strips them before
 * spreading the bag back into a DTO.
 */
export const passthroughOf = (dto: DtoRecord, known: readonly string[]): Passthrough =>
  Object.fromEntries(Object.entries(dto).filter(([key]) => !known.includes(key)))

export const withoutReserved = (passthrough: Passthrough | undefined): DtoRecord =>
  Object.fromEntries(Object.entries(passthrough ?? {}).filter(([key]) => !key.startsWith('#')))

/** JSON timestamps arrive as ISO strings. */
export const toDate = (iso: string): Date => new Date(iso)

export const toNullableDate = (iso: string | null | undefined): Date | null => (iso ? new Date(iso) : null)

/** A stored day (any ISO timestamp or `'YYYY-MM-DD'`) as `DateOnly`; null when absent or unreadable. */
export const toNullableDateOnly = (value: unknown): DateOnly | null => {
  if (typeof value !== 'string' || value.length < 10) return null
  const day = value.slice(0, 10)
  return isDateOnly(day) ? day : null
}

/** `'600'` → 600, `''` / `null` → null: some numbers were stored as strings by the old editor. */
export const toNullableNumber = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string' || value.trim() === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

// What `JSON.stringify` makes of a stored `Date`.
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/

/**
 * Field values as read: the server stores date fields as timestamps, read back as their UTC day. Without the template:
 * a full ISO timestamp is never typed in a text field in practice.
 */
export const fromDtoValues = (values: DtoRecord): FieldValues =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, fromDtoValue(value)])) as FieldValues

const fromDtoValue = (value: unknown): unknown => {
  if (typeof value === 'string') return ISO_TIMESTAMP.test(value) ? dateOnlyFromIso(value) : value
  if (Array.isArray(value) || value === null || typeof value !== 'object') return value
  return fromDtoValues(value as DtoRecord)
}

// Writing needs no conversion: a `DateOnly` is sent as `'YYYY-MM-DD'`, and the server, which validates the values
// against the template, turns each date field into `new Date('YYYY-MM-DD')`, i.e. UTC midnight.
