import type { FieldValues } from '@src/types/field-value'
import type { FormField } from '@src/types/form-template'
import { describe, expect, it } from 'vitest'
import { getPath, setPath, valuePath } from './template-fields'

describe('valuePath', () => {
  it('prefixes the id with values, dots meaning nesting', () => {
    expect(valuePath({ id: 'c5' } as FormField)).toBe('values.c5')
    expect(valuePath({ id: 'mainPhoneNumber.value' } as FormField)).toBe('values.mainPhoneNumber.value')
  })
})

describe('getPath / setPath', () => {
  it('reads and writes dotted paths, creating plain objects on the way', () => {
    const values: FieldValues = { a: { b: '1' }, list: ['1'] }
    expect(getPath(values, 'a.b')).toBe('1')
    expect(getPath(values, 'a.x.y')).toBeUndefined()
    setPath(values, 'a.c', '2')
    setPath(values, 'n.m.k', '3')
    setPath(values, 'list.x', '4')
    expect(values).toMatchObject({ a: { b: '1', c: '2' }, n: { m: { k: '3' } } })
    expect(Array.isArray(values.list)).toBe(false)
  })
})
