import { describe, expect, it } from 'vitest'
import {
  effectiveNodes,
  type StoredNode,
  validateTemplate,
  ValidationError,
  validateValues,
} from './document-validation'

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

// One case = a control (type and rules) + a value + the expected error, or `undefined` when the value is accepted.
// A case without value sends no value at all. Extend these tables rather than adding single tests.
type Control = Partial<StoredNode> & { controlType: string }
type ValueCase = [name: string, control: Control, value: unknown, error?: string]
type TransformCase = [name: string, control: Control, values: Record<string, unknown>, stored: object]

const withControl = (control: Control) => ({ fields: [node(control.id ?? 'f', control.controlType, control)] })

const address = (extra: Record<string, string> = {}) => ({
  civicNumber: '1',
  streetName: 'Main',
  app: '',
  city: 'Laval',
  postalCode: 'H7A',
  ...extra,
})

const valueCases: ValueCase[] = [
  ...['grid', 'title', 'paragraph', 'file'].map((controlType): ValueCase => [
    `${controlType} is not an input: never required`,
    { controlType, required: true },
    undefined,
  ]),
  ['input: undefined is empty', { controlType: 'input', required: true }, undefined, 'required'],
  ['input: null is empty', { controlType: 'input', required: true }, null, 'required'],
  ['input: empty string is empty', { controlType: 'input', required: true }, '', 'required'],
  ['input: blank string is empty', { controlType: 'input', required: true }, '   ', 'required'],
  ['input: text is not empty', { controlType: 'input', required: true }, ' x ', undefined],
  ['input: a number is not a string', { controlType: 'input', required: true }, 0, 'isOfTypeString'],
  ['input: optional and undefined', { controlType: 'input' }, undefined, undefined],
  ['input: optional and null', { controlType: 'input' }, null, undefined],
  ['input: optional and blank', { controlType: 'input' }, '  ', undefined],
  ['input: optional and not a string', { controlType: 'input' }, 5, 'isOfTypeString'],
  ['input: maxLength null means no limit', { controlType: 'input', maxLength: null }, 'x'.repeat(5000), undefined],
  ['input: maxLength empty means no limit', { controlType: 'input', maxLength: '' }, 'x'.repeat(5000), undefined],
  [
    'input: nested id, parent missing',
    { controlType: 'input', id: 'phone.value', required: true },
    undefined,
    'required',
  ],
  ['checkbox: true', { controlType: 'checkbox' }, true, undefined],
  ['checkbox: false', { controlType: 'checkbox' }, false, undefined],
  ['checkbox: undefined', { controlType: 'checkbox' }, undefined, undefined],
  ['checkbox: a string', { controlType: 'checkbox' }, 'true', 'isOfTypeBool'],
  ['checkbox: null', { controlType: 'checkbox' }, null, 'isOfTypeBool'],
  ['date: empty and optional', { controlType: 'date' }, '', undefined],
  ['date: null and optional', { controlType: 'date' }, null, undefined],
  ['date: empty and required', { controlType: 'date', required: true }, '', 'required'],
  ['date: invalid', { controlType: 'date' }, 'not a date', 'isOfTypeDate'],
  ...[
    ['below minValue', '2019-12-31', 'isGte'],
    ['on minValue', '2020-01-01', undefined],
    ['on maxValue', '2030-12-31', undefined],
    ['above maxValue', '2031-01-01', 'isLte'],
  ].map(([where, value, error]): ValueCase => [
    `date: ${where}`,
    { controlType: 'date', minValue: '2020-01-01', maxValue: '2030-12-31' },
    value,
    error,
  ]),
  ['input: maxLength reached', { controlType: 'input', maxLength: 3 }, 'abc', undefined],
  ['input: maxLength exceeded', { controlType: 'input', maxLength: 3 }, 'abcd', 'maxLength'],
  ['checkbox-list: not an array', { controlType: 'checkbox-list' }, 'x', 'isOfTypeArray'],
  ['checkbox-list: missing', { controlType: 'checkbox-list', choices: [choice('1', 'A')] }, undefined, undefined],
  ['checkbox-list: known choice', { controlType: 'checkbox-list', choices: [choice('1', 'A')] }, ['1'], undefined],
  [
    'checkbox-list: known and unknown choices',
    { controlType: 'checkbox-list', choices: [choice('1', 'A')] },
    ['1', '2'],
    'oneOf',
  ],
  ['checkbox-list: unknown choice', { controlType: 'checkbox-list', choices: [choice('1', 'A')] }, ['2'], 'oneOf'],
  ['address: complete and required', { controlType: 'address', required: true }, address(), undefined],
  ['address: required and undefined', { controlType: 'address', required: true }, undefined, 'required'],
  ['address: required and empty', { controlType: 'address', required: true }, {}, 'required'],
  ['address: optional and undefined', { controlType: 'address' }, undefined, undefined],
  ['address: optional and incomplete', { controlType: 'address' }, { city: 'Laval' }, undefined],
  [
    'address: required, civicNumber blank',
    { controlType: 'address', required: true },
    address({ civicNumber: ' ' }),
    'required',
  ],
  [
    'address: required, streetName blank',
    { controlType: 'address', required: true },
    address({ streetName: ' ' }),
    'required',
  ],
  ['address: required, city blank', { controlType: 'address', required: true }, address({ city: ' ' }), 'required'],
  [
    'address: required, postalCode blank',
    { controlType: 'address', required: true },
    address({ postalCode: ' ' }),
    'required',
  ],
  ['table: an object', { controlType: 'table' }, { L1: { col1: 'x' } }, undefined],
  ['table: undefined', { controlType: 'table' }, undefined, undefined],
  ['table: a string', { controlType: 'table' }, 'x', 'isOfTypeObject'],
  ['table: null', { controlType: 'table' }, null, 'isOfTypeObject'],
]

// The stored result: date fields transformed, other values kept as sent.
const transformCases: TransformCase[] = [
  ['a date becomes UTC midnight', { controlType: 'date' }, { f: '2025-06-01' }, { f: '2025-06-01T00:00:00.000Z' }],
  ['an empty date is null', { controlType: 'date' }, { f: '' }, { f: null }],
  ['a null date is null', { controlType: 'date' }, { f: null }, { f: null }],
  ['an absent date stays absent', { controlType: 'date' }, {}, {}],
  ['other values are kept', { controlType: 'input' }, { f: ' x ', g: 1 }, { f: ' x ', g: 1 }],
]

// One case = a template tweak (a control replaced, or top-level properties) + the expected errors by path.
const templateCases: [name: string, tweak: Control | Record<string, unknown>, errors?: Record<string, string>][] = [
  ['a valid template', {}, undefined],
  ['maxLength null means no limit', { id: 'c12', controlType: 'input', maxLength: null }, undefined],
  ['maxLength empty means no limit', { id: 'c12', controlType: 'input', maxLength: '' }, undefined],
  ...['input', 'checkbox', 'textarea', 'rich-text', 'radio-list', 'checkbox-list', 'combobox', 'date'].flatMap(
    (type) =>
      [
        [
          `${type}: french label required`,
          { id: 'c12', controlType: type, labels: labels('', 'x') },
          { 'fields.c12': 'labels.required' },
        ],
        [
          `${type}: english label required`,
          { id: 'c12', controlType: type, labels: labels('x', '') },
          { 'fields.c12': 'labels.required' },
        ],
      ] as typeof templateCases,
  ),
  ...['input', 'date'].map(
    (type) =>
      [
        `${type}: labels missing`,
        { id: 'c12', controlType: type, labels: undefined },
        { 'fields.c12': 'labels.required' },
      ] as (typeof templateCases)[number],
  ),
  ...['radio-list', 'checkbox-list', 'combobox'].flatMap((type) => {
    const withChoices = (...choices: unknown[]) => ({ id: 'c12', controlType: type, choices })
    const err = (code: string) => ({ 'fields.c12': code })
    const l = (fr: string, en: string) => ({ id: '2', labels: labels(fr, en) })
    return [
      [`${type}: two choices are enough`, withChoices(choice('1', 'A'), choice('2', 'B')), undefined],
      [`${type}: no choices`, { id: 'c12', controlType: type }, err('commonErrors.notEnoughRows')],
      [`${type}: one choice`, withChoices(choice('1', 'A')), err('commonErrors.notEnoughRows')],
      [
        `${type}: french choice label required`,
        withChoices(choice('1', 'A'), l('', 'B')),
        err('choices.labels.required'),
      ],
      [
        `${type}: english choice label required`,
        withChoices(choice('1', 'A'), l('B', '')),
        err('choices.labels.required'),
      ],
      [`${type}: choice labels missing`, withChoices(choice('1', 'A'), { id: '2' }), err('choices.labels.required')],
      [`${type}: first choice unlabeled`, withChoices(l('', ''), choice('1', 'A')), err('choices.labels.required')],
      [
        `${type}: duplicate french label`,
        withChoices(choice('1', 'A'), l('A', 'B')),
        err('formTemplates.duplicateFrenchLabel'),
      ],
      [
        `${type}: duplicate french label after trim`,
        withChoices(choice('1', 'A'), l(' A ', 'B')),
        err('formTemplates.duplicateFrenchLabel'),
      ],
      [
        `${type}: duplicate english label`,
        withChoices(choice('1', 'A'), l('B', 'A')),
        err('formTemplates.duplicateEnglishLabel'),
      ],
      [
        `${type}: duplicate english label after trim`,
        withChoices(choice('1', 'A'), l('B', ' A ')),
        err('formTemplates.duplicateEnglishLabel'),
      ],
      [
        `${type}: duplicate value`,
        withChoices(choice('1', 'A'), { id: '1', labels: labels('B', 'B') }),
        err('formTemplates.duplicateValue'),
      ],
      [
        `${type}: duplicate value after trim`,
        withChoices(choice('1', 'A'), { id: ' 1 ', labels: labels('B', 'B') }),
        err('formTemplates.duplicateValue'),
      ],
      [
        `${type}: numeric values`,
        withChoices({ id: 1, labels: labels('A', 'A') }, { id: 2, labels: labels('B', 'B') }),
        undefined,
      ],
      [
        `${type}: numeric duplicate value`,
        withChoices({ id: 1, labels: labels('A', 'A') }, { id: 1, labels: labels('B', 'B') }),
        err('formTemplates.duplicateValue'),
      ],
    ] as typeof templateCases
  }),
  ['paragraph: no label needed', { id: 'c12', controlType: 'paragraph', labels: undefined }, undefined],
  [
    'maxLength 0 is out of range',
    { id: 'c12', controlType: 'input', maxLength: 0 },
    { 'fields.c12': 'maxLength.withinRange' },
  ],
  ...(
    [
      ['grid columnCount 0', 'grid', 'columnCount', 0, 'columnCount.withinRange'],
      ['grid columnCount 1', 'grid', 'columnCount', 1, undefined],
      ['grid columnCount 4', 'grid', 'columnCount', '4', undefined],
      ['grid columnCount 5', 'grid', 'columnCount', 5, 'columnCount.withinRange'],
      ['grid columnCount 2.5', 'grid', 'columnCount', 2.5, 'columnCount.withinRange'],
      ['grid columnCount null', 'grid', 'columnCount', null, undefined],
      ['non-grid ignores columnCount', 'input', 'columnCount', 9, undefined],
      ['maxLength 1', 'input', 'maxLength', 1, undefined],
      ['maxLength 4096', 'input', 'maxLength', '4096', undefined],
      ['maxLength 4097', 'input', 'maxLength', 4097, 'maxLength.withinRange'],
      ['maxLength 1.5', 'input', 'maxLength', 1.5, 'maxLength.withinRange'],
      ['minHeight 99', 'rich-text', 'minHeight', 99, 'minHeight.withinRange'],
      ['minHeight 100', 'rich-text', 'minHeight', 100, undefined],
      ['minHeight 1024', 'rich-text', 'minHeight', 1024, undefined],
      ['minHeight 1025', 'rich-text', 'minHeight', 1025, 'minHeight.withinRange'],
    ] as const
  ).map(
    ([name, type, key, value, code]) =>
      [
        `${name}`,
        { id: 'c12', controlType: type, [key]: value },
        code && { 'fields.c12': code },
      ] as (typeof templateCases)[number],
  ),
  ...(
    [
      ['clientLink', 'NO_LINK', 'MANDATORY'],
      ['documentDate', 'USE_CREATION_DATE', 'SET_BY_USER'],
      ['documentStatus', 'NO_DRAFT', 'USE_DRAFT'],
    ] as const
  ).flatMap(
    ([key, a, b]) =>
      [
        [`${key} ${a}`, { [key]: a }, undefined],
        [`${key} ${b}`, { [key]: b }, undefined],
        [`${key} unknown`, { [key]: 'OTHER' }, { [key]: 'oneOf' }],
        [`${key} missing`, { [key]: undefined }, { [key]: 'oneOf' }],
      ] as typeof templateCases,
  ),
  ['documentDateLabels french missing', { documentDateLabels: labels('', 'Date') }, { documentDateLabels: 'required' }],
  [
    'documentDateLabels english missing',
    { documentDateLabels: labels('Date', '') },
    { documentDateLabels: 'required' },
  ],
  ['documentDateLabels both missing', { documentDateLabels: labels('', '') }, { documentDateLabels: 'required' }],
  ['documentDateLabels undefined', { documentDateLabels: undefined }, { documentDateLabels: 'required' }],
  ['fields not an array', { fields: 'x' }, { fields: 'isOfTypeArray' }],
  ['fields missing', { fields: undefined }, { fields: 'isOfTypeArray' }],
]

describe('validation of document values', () => {
  it('accepts valid values and stores date fields as UTC midnight', () => {
    expect(validateValues(template, validValues)).toEqual({ ...validValues, c6: '2025-06-01T00:00:00.000Z' })
  })

  it.each(valueCases)('%s', (_name, control, value, error) => {
    const id = control.id ?? 'f'
    const values = value === undefined ? {} : { [id]: value }
    expect(errorsOf(() => validateValues(withControl(control), values))).toEqual(error ? { [id]: error } : undefined)
  })

  it.each(transformCases)('stores: %s', (_name, control, values, stored) => {
    expect(validateValues(withControl(control), values)).toEqual(stored)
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

  it('accepts the legacy shapes the new form sends back: unknown keys, titles, missing optional fields', () => {
    const legacy = {
      c2: '',
      c5: '1',
      c8: '2',
      c12: '45',
      c17: '<p><br></p><p></p>',
      removed: new Date('2019-05-01T00:00:00.000Z'),
      flag: true,
      list: ['a'],
      gone: null,
    }
    expect(validateValues(template, legacy)).toEqual(legacy)
  })

  it('refuses, as the old server, a single choice stored as false or as an array, and missing required fields', () => {
    expect(errorsOf(() => validateValues(template, { ...validValues, c5: ['1'], c8: false }, 'values.'))).toEqual({
      'values.c5': 'isOfTypeString',
      'values.c8': 'isOfTypeString',
    })
    const { c8: _c8, c12: _c12, ...missing } = validValues
    expect(errorsOf(() => validateValues(template, { ...missing, c17: '' }, 'values.'))).toEqual({
      'values.c8': 'required',
      'values.c12': 'required',
      'values.c17': 'required',
    })
  })

  it('accepts an archived choice already stored', () => {
    expect(errorsOf(() => validateValues(template, { ...validValues, c5: '3' }))).toBeUndefined()
  })

  describe('a node id repeated (doc/plan/step-15.md, 15.4)', () => {
    // As production: a checkbox, then a required radio list without `order` under the same id.
    const checkbox = node('c40', 'checkbox')
    const { order: _order, ...radio } = node('c40', 'radio-list', {
      required: true,
      choices: [choice('1', 'A'), choice('2', 'B')],
    })
    const repeated = { ...template, fields: [...template.fields, checkbox, radio] }
    const stored = validateValues(template, validValues)

    it('keeps the last node of each id, as the old app (keyBy, lodash set)', () => {
      const date = node('c41', 'date')
      const input = node('c41', 'input')
      expect(effectiveNodes([checkbox, input, radio, date])).toEqual([radio, date])
      expect(effectiveNodes([date, input])).toEqual([input])
      expect(effectiveNodes([])).toEqual([])
    })

    it('validates the value against the last node only', () => {
      expect(validateValues(repeated, { ...validValues, c40: '2' })).toEqual({ ...stored, c40: '2' })
      expect(errorsOf(() => validateValues(repeated, { ...validValues, c40: true }))).toEqual({ c40: 'isOfTypeString' })
      expect(errorsOf(() => validateValues(repeated, validValues))).toEqual({ c40: 'required' })
    })

    it('converts a date by the last node only', () => {
      const shadowedDate = { ...template, fields: [...template.fields, node('c40', 'date'), node('c40', 'input')] }
      expect(validateValues(shadowedDate, { ...validValues, c40: '2025-06-01' })).toEqual({
        ...stored,
        c40: '2025-06-01',
      })
    })
  })

  it.each(templateCases)('template: %s', (_name, tweak, errors) => {
    const candidate =
      'controlType' in tweak
        ? { ...template, fields: template.fields.map((f) => (f.id === tweak.id ? { ...f, ...tweak } : f)) }
        : { ...template, ...tweak }
    expect(errorsOf(() => validateTemplate(candidate))).toEqual(errors)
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
