import type { StoredNode } from '@keeptrack/shared/document-validation'
import { Decimal128, ObjectId } from 'mongodb'
import { describe, expect, it } from 'vitest'
import { HttpError } from '../errors'
import { isObjectIdString, toDate, toObjectId, toWire, valuesToDb, zObjectId } from './convert'

const ID = '5bf88f6c0eb2621ae8703175'

describe('isObjectIdString', () => {
  it('accepts a 24 hex characters string only, not what merely prints as one', () => {
    expect(isObjectIdString(ID)).toBe(true)
    expect(isObjectIdString(new ObjectId(ID))).toBe(false)
    expect(isObjectIdString([ID])).toBe(false)
    expect(isObjectIdString(undefined)).toBe(false)
  })
})

describe('toObjectId', () => {
  it('converts a 24 hex characters id', () => {
    expect(toObjectId(ID)).toEqual(new ObjectId(ID))
  })

  it.each(['', 'abc', 'zzzzzzzzzzzzzzzzzzzzzzzz', '123456789012', 42, `x${ID}`, `${ID}x`])(
    'refuses %j with a 400',
    (value) => {
      expect(() => toObjectId(value)).toThrow(expect.objectContaining({ status: 400 }) as HttpError)
    },
  )
})

describe('zObjectId', () => {
  it('hands an ObjectId to the handler', () => {
    expect(zObjectId.parse(ID)).toEqual(new ObjectId(ID))
    expect(zObjectId.safeParse('nope').success).toBe(false)
    expect(zObjectId.safeParse(`x${ID}`).success).toBe(false)
  })
})

describe('toDate', () => {
  it('converts an ISO string or a timestamp', () => {
    expect(toDate('2024-03-01T05:00:00.000Z')).toEqual(new Date('2024-03-01T05:00:00.000Z'))
    expect(toDate(0)).toEqual(new Date(0))
  })

  it('refuses an invalid date with a 400', () => {
    expect(() => toDate('not a date')).toThrow(
      expect.objectContaining({ status: 400, message: 'Invalid date' }) as HttpError,
    )
    expect(() => toDate(true)).toThrow(HttpError)
  })
})

describe('toWire', () => {
  it('turns every ObjectId and Date into a string, at any depth', () => {
    const id = new ObjectId(ID)
    const date = new Date('2024-03-01T05:00:00.000Z')
    expect(toWire({ id, list: [id, { date }], nested: { date, text: 'a', n: 1, empty: null } })).toEqual({
      id: ID,
      list: [ID, { date: '2024-03-01T05:00:00.000Z' }],
      nested: { date: '2024-03-01T05:00:00.000Z', text: 'a', n: 1, empty: null },
    })
  })

  it('leaves a driver value that is not a plain object as it is', () => {
    const amount = Decimal128.fromString('12.50')
    expect(toWire({ amount }).amount).toBe(amount)
  })

  it('keeps null, undefined and primitives', () => {
    expect(toWire(null)).toBeNull()
    expect(toWire(undefined)).toBeUndefined()
    expect(toWire({ a: undefined, b: 'x', c: 2, d: true })).toEqual({ a: undefined, b: 'x', c: 2, d: true })
  })

  it('converts the fields of an object without prototype', () => {
    const bare = Object.assign(Object.create(null) as object, { id: new ObjectId(ID) })
    expect(toWire(bare)).toEqual({ id: ID })
  })

  it('answers null for an invalid date, as JSON', () => {
    expect(toWire({ date: new Date(Number.NaN) })).toEqual({ date: null })
  })
})

describe('valuesToDb', () => {
  const node = (id: string, controlType: string): StoredNode => ({ id, controlType, parentId: 'g', order: 0 })
  const fields = [node('born', 'date'), node('name', 'input'), node('address.since', 'date'), node('seen', 'date')]

  it("stores the template's date fields as Date, empty as null, and leaves the rest as is", () => {
    const values = { born: '1990-05-01T00:00:00.000Z', name: '2024-01-01', address: { since: '' }, other: 'x' }
    expect(valuesToDb(fields, values)).toEqual({
      born: new Date('1990-05-01T00:00:00.000Z'),
      name: '2024-01-01',
      address: { since: null },
      other: 'x',
    })
    expect(values.born).toBe('1990-05-01T00:00:00.000Z')
  })

  it('does not add an absent date field', () => {
    expect(valuesToDb(fields, { name: 'a' })).toEqual({ name: 'a' })
  })

  it('converts by the last node of a repeated id only, as the old app (step 15.4)', () => {
    const repeated = [node('due', 'date'), node('due', 'input'), node('seen', 'input'), node('seen', 'date')]
    expect(valuesToDb(repeated, { due: '2024-01-01', seen: '2024-01-02' })).toEqual({
      due: '2024-01-01',
      seen: new Date('2024-01-02'),
    })
  })
})
