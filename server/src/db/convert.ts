import { effectiveNodes, getPath, setPath, type StoredNode } from '@keeptrack/shared/document-validation'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { badRequest } from '../errors'

// Boundary between the wire (ids as strings, dates as ISO strings, `id`) and Mongo (ObjectId, Date, `_id`).
// Reading is generic, like the old server's `res.json`: every ObjectId and Date becomes a string, wherever it is.
// Writing is declared per collection and per field (`codecs.ts`), so a value is stored with the type the old server
// gave it, and an undeclared field is stored as is (an unknown field is kept, never retyped).

const OBJECT_ID = /^[0-9a-f]{24}$/i

export const isObjectIdString = (value: unknown): value is string => typeof value === 'string' && OBJECT_ID.test(value)

/** A 24 hex characters id; anything else is a 400. */
export const toObjectId = (value: unknown): ObjectId => {
  if (value instanceof ObjectId) return value
  if (!isObjectIdString(value)) throw badRequest('Invalid id')
  return new ObjectId(value)
}

/** An ISO string (or a timestamp) as a `Date`, like the old `new Date(value)`; an invalid date is a 400. */
export const toDate = (value: unknown): Date => {
  if (value instanceof Date) return value
  const date = typeof value === 'string' || typeof value === 'number' ? new Date(value) : new Date(Number.NaN)
  if (Number.isNaN(date.getTime())) throw badRequest('Invalid date')
  return date
}

/** Route schema of an id: validated as a string, handed to the handler as an `ObjectId`. */
export const zObjectId = z
  .string()
  .refine(isObjectIdString, 'objectId')
  .transform((id) => new ObjectId(id))

/**
 * Ids in both stored forms, for a filter on a field the old server sometimes stored as a string
 * (`ClientDocument.clientId`): `{ clientId: { $in: idForms(ids) } }`.
 */
export const idForms = (ids: readonly ObjectId[]): (ObjectId | string)[] => [
  ...ids,
  ...ids.map((id) => id.toHexString()),
]

/**
 * An id stored in either form (`ClientDocument.clientId`: an ObjectId or, for a template that is not `MANDATORY`, a hex
 * string) as an `ObjectId`; null for anything else (null, absent, not an id).
 */
export const objectIdOf = (value: unknown): ObjectId | null => {
  if (value instanceof ObjectId) return value
  return isObjectIdString(value) ? new ObjectId(value) : null
}

/** A field name a stored document may take from a body: Mongo would read `$…` as an operator, `a.b` as a path. */
export const isStorableKey = (key: string) => !key.startsWith('$') && !key.includes('.')

/** What a stored value becomes on the wire. */
export type Wire<T> = T extends ObjectId
  ? string
  : T extends Date
    ? string
    : T extends readonly (infer U)[]
      ? Wire<U>[]
      : T extends object
        ? { [K in keyof T]: Wire<T[K]> }
        : T

/** A stored document on the wire: `_id` → `id`, `Hidden` fields left out. */
export type Entity<Doc, Hidden extends PropertyKey = never> = {
  [K in keyof Doc as K extends Hidden ? never : K extends '_id' ? 'id' : K]: Wire<Doc[K]>
}

/** What `toDb` takes: an entity whose fields are on the wire (strings) or already stored (`ObjectId`, `Date`). */
export type Writable<Doc, Hidden extends PropertyKey = never> = {
  [K in keyof Doc as K extends Hidden ? never : K extends '_id' ? 'id' : K]: Wire<Doc[K]> | Doc[K]
}

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value) as unknown
  return prototype === Object.prototype || prototype === null
}

/** Any stored value on the wire: ObjectId → hex string, Date → ISO string (an invalid one → null, as `JSON`). */
export const toWire = <T>(value: T): Wire<T> => {
  if (value instanceof ObjectId) return value.toHexString() as Wire<T>
  if (value instanceof Date) return (Number.isNaN(value.getTime()) ? null : value.toISOString()) as Wire<T>
  if (Array.isArray(value)) return value.map(toWire) as Wire<T>
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, toWire(field)])) as Wire<T>
  }
  return value as Wire<T>
}

/**
 * A template's `date` fields in `values` (by node id, dotted ids as paths; a repeated id by its last node):
 * ISO string → `Date`, empty → null.
 */
export const valuesToDb = <T extends Record<string, unknown>>(fields: readonly StoredNode[], values: T): T => {
  const converted = structuredClone(values)
  for (const node of effectiveNodes(fields)) {
    if (node.controlType !== 'date') continue
    const value = getPath(values, node.id)
    if (value !== undefined) setPath(converted, node.id, value === null || value === '' ? null : toDate(value))
  }
  return converted
}
