import type { Collection, Document, Filter, FindOptions, ObjectId, UpdateFilter, WithId } from 'mongodb'
import { z } from 'zod'
import { toObjectId } from './db/convert'
import { FR_COLLATION } from './db/mongo'
import { badRequest } from './errors'

// The old server's list and batch conventions (`parsePagination`, `parseFilters`, `addStartsWithCriteria`, the batch
// handlers of `StandardController`), as the mock reproduces them.

/** A list answer: `{ totalCount, entities }`. */
export interface Page<T> {
  totalCount: number
  entities: T[]
}

const MAX_LIMIT = 1000

const count = z
  .string()
  .regex(/^\d+$/)
  .transform((value) => Number(value))

const paginationSchema = z.object({
  page: count.optional(),
  limit: count.optional(),
  sortby: z.string().optional(),
  sortdirection: z.enum(['asc', 'desc']).optional(),
})

/**
 * `page` / `limit` (at most 1000; absent or 0: all) / `sortby` / `sortdirection` (`asc` by default) as Mongo options.
 * `sorts`: the accepted `sortby` values, lowercase, and the stored field each sorts on. Anything else: 400.
 */
export const pageOptions = (query: Record<string, unknown>, sorts: Record<string, string> = {}): FindOptions => {
  const parsed = paginationSchema.safeParse(query)
  const sortField = parsed.data?.sortby === undefined ? undefined : sorts[parsed.data.sortby.toLowerCase()]
  if (!parsed.success || (parsed.data.sortby !== undefined && !sortField)) {
    throw badRequest('Invalid pagination parameters')
  }
  const { page, limit, sortdirection } = parsed.data
  const pageSize = limit ? Math.min(limit, MAX_LIMIT) : undefined
  return {
    ...(pageSize && { limit: pageSize, ...(page && page > 1 && { skip: (page - 1) * pageSize }) }),
    ...(sortField && { sort: { [sortField]: sortdirection === 'desc' ? -1 : 1 } }),
  }
}

/** A list's documents and their total count, compared with `FR_COLLATION` (name searches and sorts). */
export const findPage = async <Doc extends Document, T>(
  collection: Collection<Doc>,
  filter: Filter<Doc>,
  options: FindOptions,
  convert: (doc: WithId<Doc>) => T,
): Promise<Page<T>> => {
  const [docs, totalCount] = await Promise.all([
    collection.find(filter, { ...options, collation: FR_COLLATION }).toArray(),
    collection.countDocuments(filter, { collation: FR_COLLATION }),
  ])
  return { totalCount, entities: docs.map(convert) }
}

/**
 * A `true` / `false` query parameter (anything else: 400 `Invalid filters parameters`). A list's querystring schema is
 * a `z.looseObject` of its filters: the pagination parameters stay for `pageOptions`.
 */
export const zBooleanParam = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional()

/**
 * Archived or not, as the old `parseFilters`: active ones unless `isArchived=true`; both with `includeArchived=true`.
 */
export const archivedFilter = ({ isArchived, includeArchived }: { isArchived?: boolean; includeArchived?: boolean }) =>
  includeArchived ? {} : { isArchived: isArchived === true }

const HIGHEST = String.fromCodePoint(0xff_ff)

/**
 * `field` starts with `text` (trimmed), compared with `FR_COLLATION`: case and accents ignored, as the mock (but for a
 * value equal to the search but for its accents). A range, as the old `addStartsWithCriteria`, closed by U+FFFF (the
 * collation's highest character) instead of the old last character + 1 (a search ending with `z` found nothing).
 */
export const startsWith = (field: string, text: string | undefined): Record<string, unknown> => {
  const start = text?.trim().toLowerCase()
  if (!start) return {}
  return { $and: [{ [field]: { $gte: start } }, { [field]: { $lt: `${start}${HIGHEST}` } }] }
}

/** The ids of a batch (archive, restore, delete), the body's array: empty or missing → 400, an invalid id → 400. */
export const idsFromBody = (body: unknown): ObjectId[] => {
  if (!Array.isArray(body) || body.length === 0) throw badRequest('no ids provided in the body')
  return body.map(toObjectId)
}

/** Archive / restore of a batch: `isArchived` only (the old server left `modifiedOn` alone). */
export const setArchived = async <Doc extends { _id: ObjectId; isArchived: boolean }>(
  collection: Collection<Doc>,
  ids: readonly ObjectId[],
  isArchived: boolean,
) => {
  await collection.updateMany({ _id: { $in: ids } } as Filter<Doc>, { $set: { isArchived } } as UpdateFilter<Doc>)
}
