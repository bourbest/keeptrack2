import '@src/i18n/yup-locale'
import { toFormTemplate } from '@src/api/form-template-transform'
import {
  clientFormTemplate,
  legacyTemplate,
  meetingTemplate,
  registrationTemplate,
} from '@src/api/fixtures/form-templates'
import { today } from '@src/types/date-only'
import type { FieldValues } from '@src/types/field-value'
import { get, set } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { string, ValidationError } from 'yup'
import { isRichTextEmpty } from './rich-text-html'
import { getDefaultValues } from './template-defaults'
import { getTemplateSchema } from './template-schema'

const meeting = toFormTemplate(meetingTemplate)
const client = toFormTemplate(clientFormTemplate)
const emptyAddress = { civicNumber: '', streetName: '', app: '', city: '', postalCode: '' }

/** A valid meeting document. */
const validMeeting = (): FieldValues => ({
  ...getDefaultValues(meeting),
  c5: '1',
  c8: '2',
  c12: '45',
  c17: '<p>Compte rendu</p>',
})

/** Errors by path, with their i18n key. */
const errorsOf = (template = meeting, values: FieldValues = validMeeting()) => {
  try {
    getTemplateSchema(template).validateSync({ values }, { abortEarly: false })
    return {}
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    return Object.fromEntries(
      error.inner.map((inner) => [inner.path ?? '', (inner.message as unknown as { key: string }).key]),
    )
  }
}

/** The name of the failed rule by path. */
const rulesOf = (template = meeting, values: FieldValues = validMeeting(), strict = false) => {
  try {
    getTemplateSchema(template).validateSync({ values }, { abortEarly: false, strict })
    return {}
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    return Object.fromEntries(error.inner.map((inner) => [inner.path ?? '', inner.type]))
  }
}

describe('getDefaultValues', () => {
  it('gives each type its default', () => {
    expect(getDefaultValues(meeting)).toEqual({
      c5: '',
      c6: today(),
      c8: '',
      c9: [],
      c10: false,
      c12: '',
      c13: '',
      c14: '',
      c15: '',
      c17: '',
      c18: { civicNumber: '', streetName: '', app: '', city: '', postalCode: '' },
      c19: {
        L1: { col1: '', col2: '', col3: '' },
        L2: { col1: '', col2: '', col3: '' },
        L3: { col1: '', col2: '', col3: '' },
      },
    })
  })

  it('merges the defaults under the existing values', () => {
    const values = getDefaultValues(meeting, {
      c5: '2',
      c6: null,
      c9: null,
      c18: { city: 'Québec' },
      c19: { L1: { col2: 'x' } },
      extra: 'kept',
    })

    expect(values).toMatchObject({
      c5: '2',
      c6: null,
      c9: [],
      c13: '',
      c18: { civicNumber: '', city: 'Québec' },
      c19: { L1: { col1: '', col2: 'x', col3: '' }, L2: { col1: '' } },
      extra: 'kept',
    })
  })

  it('nests dotted ids', () => {
    expect(getDefaultValues(client, { mainPhoneNumber: { value: '418' } })).toMatchObject({
      mainPhoneNumber: { value: '418', messageOption: '' },
      alternatePhoneNumber: { value: '', messageOption: '' },
    })
  })

  it('keeps a stored value that is not a record where the default is one', () => {
    expect(getDefaultValues(meeting, { c18: 'Rue X', c19: { L1: 'x' } })).toMatchObject({
      c18: 'Rue X',
      c19: { L1: 'x', L2: { col1: '' } },
    })
  })

  it('does not touch the given values', () => {
    const values: FieldValues = { c18: { city: 'Québec' } }
    getDefaultValues(meeting, values)
    expect(values).toEqual({ c18: { city: 'Québec' } })
  })

  it('reads the old app’s choice values: false or null as empty, a one-element array as its element', () => {
    const registration = toFormTemplate(registrationTemplate)
    expect(getDefaultValues(meeting, { c5: ['2'], c8: false })).toMatchObject({ c5: '2', c8: '' })
    expect(getDefaultValues(meeting, { c5: false, c8: null })).toMatchObject({ c5: '', c8: '' })
    expect(getDefaultValues(registration, { c2: ['1'] })).toMatchObject({ c2: '1' })
  })

  it('keeps a choice value it cannot read, for the schema to refuse', () => {
    expect(getDefaultValues(meeting, { c5: ['1', '2'], c8: true })).toMatchObject({ c5: ['1', '2'], c8: true })
    // Malformed on purpose: outside the modeled types.
    const notText = { c5: [true] } as unknown as FieldValues
    expect(getDefaultValues(meeting, notText)).toMatchObject({ c5: [true] })
  })

  it('keeps the old app’s values without a field: unknown keys, titles and paragraphs', () => {
    const values = getDefaultValues(meeting, { c2: '', c3: '', c21: true, c22: '2019-05-01', c23: ['a'], c24: null })
    expect(values).toMatchObject({ c2: '', c3: '', c21: true, c22: '2019-05-01', c23: ['a'], c24: null })
  })
})

describe('a legacy document re-saved', () => {
  const resolved = (values: FieldValues) =>
    getTemplateSchema(meeting).validateSync({ values: getDefaultValues(meeting, values) }, { abortEarly: false }).values

  it('keeps the unknown keys and sends a combobox’s one-element array as its element', () => {
    expect(
      resolved({ ...validMeeting(), c2: '', c3: '', c5: ['2'], c21: true, c22: '2019-05-01', c23: ['a'], c24: null }),
    ).toMatchObject({ c2: '', c3: '', c5: '2', c21: true, c22: '2019-05-01', c23: ['a'], c24: null })
  })

  it('refuses only the faulty fields: a required radio at false, missing required fields, an empty rich text', () => {
    expect(errorsOf(meeting, getDefaultValues(meeting, { ...validMeeting(), c8: false }))).toEqual({
      'values.c8': 'validation.required',
    })
    const { c8: _c8, c12: _c12, c13: _c13, c10: _c10, c14: _c14, ...missing } = validMeeting()
    expect(errorsOf(meeting, getDefaultValues(meeting, { ...missing, c17: '' }))).toEqual({
      'values.c8': 'validation.required',
      'values.c12': 'validation.required',
      'values.c17': 'validation.required',
    })
    expect(errorsOf(meeting, getDefaultValues(meeting, { ...validMeeting(), c17: '<p><br></p><p></p>' }))).toEqual({
      'values.c17': 'validation.required',
    })
  })
})

describe('a document of the old editor’s template (step 15.4)', () => {
  const legacy = toFormTemplate(legacyTemplate)
  const stored: FieldValues = { c2: '', c3: '', c4: '', c7: '2', c8: '1', c9: ['2'], c11: '', c12: true, c31: '2' }

  it('holds the repeated id’s value as the radio list’s choice, an archived choice included, and saves it as is', () => {
    const values = getDefaultValues(legacy, stored)
    expect(values).toEqual(stored)
    expect(errorsOf(legacy, values)).toEqual({})
  })

  it('refuses a missing value of the repeated id on that field only', () => {
    const { c31: _c31, ...missing } = stored
    expect(errorsOf(legacy, getDefaultValues(legacy, missing))).toEqual({ 'values.c31': 'validation.required' })
  })
})

describe('getTemplateSchema', () => {
  it('accepts a valid document and ignores titles, paragraphs and unknown types', () => {
    expect(errorsOf()).toEqual({})
  })

  it('has the defaults of getDefaultValues', () => {
    expect(getTemplateSchema(meeting).getDefault()).toEqual({ values: getDefaultValues(meeting) })
  })

  it('requires non-blank text, a choice, a date, a checked box of a list, and filled rich text', () => {
    const registration = toFormTemplate(registrationTemplate)
    expect(errorsOf(registration, { ...getDefaultValues(registration), c3: '  ' })).toEqual({
      'values.c2': 'validation.required',
      'values.c3': 'validation.required',
    })
    expect(errorsOf(meeting, { ...validMeeting(), c5: '', c8: '', c17: '<p><br></p>' })).toEqual({
      'values.c5': 'validation.required',
      'values.c8': 'validation.required',
      'values.c17': 'validation.required',
    })
  })

  it('requires a checked box in a required checkbox list', () => {
    const required = structuredClone(meeting)
    const list = required.grids[2].fields[1]
    if (list.controlType === 'checkbox-list') list.required = true
    expect(errorsOf(required)).toEqual({ 'values.c9': 'validation.required' })
    expect(errorsOf(required, { ...validMeeting(), c9: ['1'] })).toEqual({})
  })

  it('checks maxLength', () => {
    expect(errorsOf(meeting, { ...validMeeting(), c12: '123456', c13: 'x'.repeat(60) })).toEqual({
      'values.c12': 'validation.maxLength',
    })
  })

  it('accepts archived choices and rejects unknown ones', () => {
    expect(errorsOf(meeting, { ...validMeeting(), c5: '3', c9: ['4'] })).toEqual({})
    expect(errorsOf(meeting, { ...validMeeting(), c5: '9', c8: '9', c9: ['1', '9'] })).toEqual({
      'values.c5': 'validation.invalid',
      'values.c8': 'validation.invalid',
      'values.c9': 'validation.invalid',
    })
  })

  it('checks date bounds and type, null being empty', () => {
    expect(errorsOf(meeting, { ...validMeeting(), c6: null })).toEqual({})
    expect(errorsOf(meeting, { ...validMeeting(), c6: '2020-01-01' })).toEqual({})
    expect(errorsOf(meeting, { ...validMeeting(), c6: '2019-12-31' })).toEqual({ 'values.c6': 'validation.dateMin' })
    expect(errorsOf(meeting, { ...validMeeting(), c6: '2030-12-31' })).toEqual({})
    expect(errorsOf(meeting, { ...validMeeting(), c6: '2031-01-01' })).toEqual({ 'values.c6': 'validation.dateMax' })
    expect(errorsOf(meeting, { ...validMeeting(), c6: '2025-02-30' })).toEqual({ 'values.c6': 'validation.invalid' })
  })

  it('requires a date when the date field is required', () => {
    const required = structuredClone(meeting)
    const date = required.grids.flatMap((grid) => grid.fields).find((field) => field.id === 'c6')
    if (date?.controlType === 'date') date.required = true
    expect(errorsOf(required, { ...validMeeting(), c6: null })).toEqual({ 'values.c6': 'validation.required' })
    expect(errorsOf(required, { ...validMeeting(), c6: '2025-01-01' })).toEqual({})
  })

  it('requires the address parts but the apartment when the address is required', () => {
    const values = getDefaultValues(client, {
      firstName: 'A',
      lastName: 'B',
      gender: 'F',
      clientTypeId: '1',
      pronoun: '2',
      address: { civicNumber: '1', streetName: 'Rue', app: '', city: '', postalCode: '' },
    })
    expect(errorsOf(client, values)).toEqual({
      'values.address.city': 'validation.required',
      'values.address.postalCode': 'validation.required',
    })
  })

  it('checks the postal code format and letters, empty being allowed when not required', () => {
    const postalCodeError = (postalCode: string) =>
      errorsOf(meeting, { ...validMeeting(), c18: { ...emptyAddress, postalCode } })['values.c18.postalCode']
    for (const postalCode of ['G1A 1A1', 'g1a1a1', 'H2Z 1W9', ''])
      expect(postalCodeError(postalCode), postalCode).toBeUndefined()
    for (const postalCode of ['G1A-1A1', '12345', 'G2I 6Z2', 'W1A 1A1', 'D1A 1A1', 'XG1A 1A1', 'G1A 1A1X'])
      expect(postalCodeError(postalCode), postalCode).toBe('validation.postalCode')
  })

  it('names the failed rule', () => {
    const required = structuredClone(meeting)
    for (const field of required.grids.flatMap((grid) => grid.fields))
      if (field.controlType === 'date') field.required = true
    expect(rulesOf(required, { ...validMeeting(), c5: '', c6: null, c17: '<p><br></p>' })).toEqual({
      'values.c5': 'required',
      'values.c6': 'required',
      'values.c17': 'required',
    })
    expect(rulesOf(meeting, { ...validMeeting(), c5: '9', c9: ['9'], c6: '2019-12-31' })).toEqual({
      'values.c5': 'oneOf',
      'values.c9': 'oneOf',
      'values.c6': 'min',
    })
    expect(rulesOf(meeting, { ...validMeeting(), c6: '2031-01-01' })).toEqual({ 'values.c6': 'max' })
  })

  it('treats a missing required text as empty', () => {
    expect(rulesOf(meeting, { ...validMeeting(), c5: undefined }, true)).toEqual({ 'values.c5': 'required' })
  })

  it('nests dotted ids', () => {
    expect(
      errorsOf(client, { ...getDefaultValues(client), mainPhoneNumber: { value: '', messageOption: '7' } }),
    ).toMatchObject({ 'values.mainPhoneNumber.messageOption': 'validation.invalid' })
  })

  it('adds fieldSchemas to the fields, dotted ids included, keeping the generated rules', () => {
    const schema = getTemplateSchema(client, {
      firstName: string().max(3),
      'mainPhoneNumber.value': string().max(3),
    })
    const errorAt = (path: string, values: FieldValues) => {
      try {
        schema.validateSyncAt(path, { values })
        return undefined
      } catch (error) {
        return ((error as ValidationError).message as unknown as { key: string }).key
      }
    }
    const values = getDefaultValues(client)
    expect(errorAt('values.firstName', values)).toBe('validation.required')
    expect(errorAt('values.firstName', { ...values, firstName: 'Abcd' })).toBe('validation.maxLength')
    expect(
      errorAt('values.mainPhoneNumber.value', { ...values, mainPhoneNumber: { value: '1234', messageOption: '' } }),
    ).toBe('validation.maxLength')
  })
})

describe('isRichTextEmpty', () => {
  it.each(['', '<p><br></p>', '<p> &nbsp;</p><p><br></p>', '<ul><li></li></ul>'])('%j is empty', (html) => {
    expect(isRichTextEmpty(html)).toBe(true)
  })

  it('sees text', () => {
    expect(isRichTextEmpty('<p>a</p>')).toBe(false)
  })
})

// react-hook-form reads a numeric path segment as an array index when it has to create the container: a table line or
// column id like `1` is safe only because the defaults always build the whole table.
describe('react-hook-form and numeric path segments', () => {
  it('creates an array for a missing container', () => {
    const values: FieldValues = {}
    set(values, 'values.c19.1.2', 'x')
    expect(Array.isArray((values.values as FieldValues).c19)).toBe(true)
  })

  it('writes into an existing object', () => {
    const values = { values: { c19: { 1: { 2: '' } } } }
    set(values, 'values.c19.1.2', 'x')
    expect(values.values.c19).toEqual({ 1: { 2: 'x' } })
    expect(get(values, 'values.c19.1.2')).toBe('x')
  })
})
