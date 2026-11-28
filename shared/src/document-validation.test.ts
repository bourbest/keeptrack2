import { describe, expect, it } from 'vitest'
import { type StoredNode, validateTemplate, ValidationError, validateValues } from './document-validation'

// A template as the old server stores it, quirks included: `maxLength: '5'` and `columnCount: '1'` as strings.

const labels = (fr: string, en: string) => ({ fr, en })
const choice = (id: string, fr: string, extra: Record<string, unknown> = {}) => ({
  id,
  labels: labels(fr, fr),
  ...extra,
})
const node = (id: string, controlType: string, extra: Record<string, unknown> = {}): StoredNode => ({
  id,
  controlType,
  labels: labels(id, id),
  order: 0,
  parentId: 'c1',
  ...extra,
})

const template = {
  name: 'Suivi de rencontre',
  clientLink: 'MANDATORY',
  documentDate: 'SET_BY_USER',
  documentStatus: 'USE_DRAFT',
  documentDateLabels: labels('Date', 'Date'),
  fields: [
    { id: 'c1', controlType: 'grid', columnCount: '1', order: 0, parentId: 'c0' },
    node('c2', 'title'),
    node('c5', 'combobox', {
      required: true,
      choices: [choice('1', 'Bureau'), choice('2', 'Domicile'), choice('3', 'Téléphone', { isArchived: true })],
    }),
    node('c6', 'date', { minValue: '2020-01-01T00:00:00.000Z', maxValue: '2030-12-31T00:00:00.000Z' }),
    node('c8', 'radio-list', { required: true, choices: [choice('1', 'Bonne'), choice('2', 'Moyenne')] }),
    node('c9', 'checkbox-list', { choices: [choice('1', 'Logement'), choice('3', 'Santé')] }),
    node('c10', 'checkbox'),
    node('c12', 'input', { required: true, maxLength: '5' }),
    node('c17', 'rich-text', { required: true, minHeight: 300 }),
    node('c18', 'address'),
    node('c19', 'table'),
    node('c20', 'file'),
  ],
}

const validValues = {
  c5: '1',
  c6: '2025-06-01',
  c8: '2',
  c9: ['1', '3'],
  c10: true,
  c12: '45',
  c17: '<p>Compte rendu</p>',
  c18: { civicNumber: '', streetName: '', app: '', city: '', postalCode: '' },
  c19: { L1: { col1: 'x' } },
}

const errorsOf = (run: () => unknown) => {
  try {
    run()
  } catch (error) {
    if (error instanceof ValidationError) return error.errors
    throw error
  }
  return undefined
}

describe('validation of document values', () => {
  it('accepts valid values and stores date fields as UTC midnight', () => {
    expect(validateValues(template, validValues).c6).toBe('2025-06-01T00:00:00.000Z')
  })

  it('rejects required, length, choice and date bound violations', () => {
    expect(
      errorsOf(() =>
        validateValues(template, { ...validValues, c5: '', c6: '2019-12-31', c8: '9', c12: '123456' }, 'values.'),
      ),
    ).toEqual({
      'values.c5': 'required',
      'values.c6': 'isGte',
      'values.c8': 'oneOf',
      'values.c12': 'maxLength',
    })
  })

  it('accepts an archived choice already stored', () => {
    expect(errorsOf(() => validateValues(template, { ...validValues, c5: '3' }))).toBeUndefined()
  })

  it('checks the template structure', () => {
    expect(errorsOf(() => validateTemplate({ ...template, name: '' }))).toEqual({ name: 'required' })
    const fields = template.fields.map((field) =>
      field.id === 'c8' ? { ...field, choices: [choice('1', 'A')] } : field,
    )
    expect(errorsOf(() => validateTemplate({ ...template, fields }))).toEqual({
      'fields.c8': 'commonErrors.notEnoughRows',
    })
  })

  it('names the violated schema in the error message', () => {
    expect(() => validateValues(template, { ...validValues, c5: '' })).toThrow('Document does not respect Form Schema')
    expect(() => validateTemplate({ ...template, name: '' })).toThrow('Given entity does not respect Schema')
  })
})
