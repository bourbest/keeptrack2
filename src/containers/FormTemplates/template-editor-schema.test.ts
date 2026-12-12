import '@src/i18n/yup-locale'
import { toFormTemplate } from '@src/api/form-template-transform'
import { legacyTemplate, meetingTemplate, seedFormTemplates } from '@src/api/fixtures/form-templates'
import type { FormField, FormTemplate } from '@src/types/form-template'
import type { FieldErrors } from 'react-hook-form'
import { set } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { ValidationError } from 'yup'
import { addGrid, insertField, newField, newTemplate } from './template-editor'
import {
  editorPath,
  hasPropertyErrors,
  nodeIdsInError,
  templateEditorSchema,
  type TemplateEditorValues,
} from './template-editor-schema'

const editorValues = ({
  name,
  clientLink,
  usesDraft,
  documentDate,
  documentDateLabels,
  grids,
}: TemplateEditorValues) => ({
  name,
  clientLink,
  usesDraft,
  documentDate,
  documentDateLabels,
  grids,
})

/** Errors by path, with their i18n keys. */
const errorsOf = (values: TemplateEditorValues) => {
  try {
    templateEditorSchema.validateSync(values, { abortEarly: false })
    return {}
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    const errors: Record<string, string[]> = {}
    for (const inner of error.inner)
      (errors[inner.path ?? ''] ??= []).push((inner.message as unknown as { key: string }).key)
    return errors
  }
}

/** A new template holding one field, changed by `change`. */
const withField = <T extends FormField>(field: T, change: (field: T) => void = () => undefined) => {
  const template = newTemplate('Test')
  change(field)
  return { ...template, grids: insertField(template.grids, field, template.grids[0].id, 0) }
}

const fieldErrors = (field: FormField, change?: (field: FormField) => void) => {
  const errors = errorsOf(withField(field, change))
  return Object.fromEntries(Object.entries(errors).map(([path, key]) => [path.replace('grids[0].fields[0].', ''), key]))
}

describe('templateEditorSchema', () => {
  it('accepts every seed template as is', () => {
    for (const dto of [...seedFormTemplates, legacyTemplate]) {
      expect(errorsOf(editorValues(toFormTemplate(dto))), dto.name).toEqual({})
    }
  })

  it('accepts a new template and a new field of each type', () => {
    let template = newTemplate('Nouveau formulaire')
    for (const type of [
      'input',
      'checkbox',
      'textarea',
      'rich-text',
      'radio-list',
      'checkbox-list',
      'combobox',
      'date',
      'title',
      'paragraph',
      'address',
      'table',
    ] as const) {
      template = {
        ...template,
        grids: insertField(template.grids, newField(type, template.grids), template.grids[0].id, 0),
      }
    }
    expect(errorsOf({ ...template, grids: addGrid(template.grids) })).toEqual({})
  })

  it('requires the name and the date labels', () => {
    const template = { ...newTemplate('  '), documentDateLabels: { fr: '', en: 'Date' } }
    expect(errorsOf(template)).toEqual({
      name: ['validation.required'],
      'documentDateLabels.fr': ['validation.required'],
    })
  })

  it('requires labels except on addresses and tables', () => {
    const empty = (field: FormField) => {
      field.labels = { fr: '', en: ' ' }
    }
    expect(fieldErrors(newField('input', []), empty)).toEqual({
      'labels.fr': ['validation.required'],
      'labels.en': ['validation.required'],
    })
    expect(fieldErrors(newField('title', []), empty)).toHaveProperty(['labels.fr'])
    expect(fieldErrors(newField('address', []), empty)).toEqual({})
    expect(fieldErrors(newField('table', []), empty)).toEqual({})
  })

  it.each(['checkbox', 'textarea', 'rich-text', 'radio-list', 'checkbox-list', 'combobox', 'date'] as const)(
    'requires the labels of a %s',
    (type) => {
      expect(
        fieldErrors(newField(type, []), (field) => {
          field.labels = { fr: '', en: ' ' }
        }),
      ).toEqual({ 'labels.fr': ['validation.required'], 'labels.en': ['validation.required'] })
    },
  )

  it('reads paragraph labels as rich text', () => {
    expect(
      fieldErrors(newField('paragraph', []), (field) => {
        field.labels = { fr: '<p></p>', en: '<p>Texte</p>' }
      }),
    ).toEqual({ 'labels.fr': ['validation.required'] })
  })

  it('bounds maxLength and minHeight', () => {
    expect(
      fieldErrors(newField('textarea', []), (field) => Object.assign(field, { maxLength: 5000, minHeight: 50 })),
    ).toEqual({ maxLength: ['validation.max'], minHeight: ['validation.min'] })
    expect(fieldErrors(newField('input', []), (field) => Object.assign(field, { maxLength: 1.5 }))).toEqual({
      maxLength: ['validation.integer'],
    })
    expect(fieldErrors(newField('input', []), (field) => Object.assign(field, { maxLength: '' }))).toEqual({})
  })

  it('bounds the height of a rich text and the level of a title', () => {
    expect(fieldErrors(newField('rich-text', []), (field) => Object.assign(field, { minHeight: 50 }))).toEqual({
      minHeight: ['validation.min'],
    })
    const level = (headerLevel: number) => (field: FormField) => Object.assign(field, { headerLevel })
    expect(fieldErrors(newField('title', []), level(0))).toEqual({ headerLevel: ['validation.min'] })
    expect(fieldErrors(newField('title', []), level(5))).toEqual({ headerLevel: ['validation.max'] })
    expect(fieldErrors(newField('title', []), level(4))).toEqual({})
  })

  it('needs two choices, archived ones included, with unique labels and ids', () => {
    const choices = (field: FormField) => (field as Extract<FormField, { choices: unknown }>).choices
    expect(fieldErrors(newField('radio-list', []), (field) => choices(field).splice(1))).toEqual({
      choices: ['formTemplates.errors.minChoices'],
    })
    expect(
      fieldErrors(newField('combobox', []), (field) => {
        choices(field).splice(2)
        choices(field)[1].isArchived = true
      }),
    ).toEqual({})
    expect(
      fieldErrors(newField('combobox', []), (field) => {
        choices(field)[2].labels.fr = ' Pommes '
      }),
    ).toEqual({ 'choices[2].labels.fr': ['formTemplates.errors.duplicateFr'] })
    expect(
      fieldErrors(newField('checkbox-list', []), (field) => {
        choices(field)[1].labels.en = 'Apples'
      }),
    ).toEqual({ 'choices[1].labels.en': ['formTemplates.errors.duplicateEn'] })
    expect(
      fieldErrors(newField('checkbox-list', []), (field) => {
        choices(field)[1].id = '1'
      }),
    ).toEqual({ 'choices[1].id': ['formTemplates.errors.duplicateId'] })
  })

  it('requires the id and both labels of every choice', () => {
    expect(
      fieldErrors(newField('radio-list', []), (field) => {
        const [choice] = (field as Extract<FormField, { choices: unknown }>).choices
        choice.id = ' '
        choice.labels = { fr: '', en: ' ' }
      }),
    ).toEqual({
      'choices[0].id': ['validation.required'],
      'choices[0].labels.fr': ['validation.required'],
      'choices[0].labels.en': ['validation.required'],
    })
  })

  it('does not check the uniqueness of choices that are absent', () => {
    expect(
      fieldErrors(newField('combobox', []), (field) => {
        delete (field as Partial<Extract<FormField, { choices: unknown }>>).choices
      }),
    ).toEqual({})
  })

  it('wants the date max on or after the min', () => {
    const bounds = (minValue: string | null, maxValue: string | null) => (field: FormField) =>
      Object.assign(field, { minValue, maxValue })
    expect(fieldErrors(newField('date', []), bounds('2025-02-01', '2025-01-01'))).toEqual({
      maxValue: ['formTemplates.errors.maxBeforeMin'],
    })
    expect(fieldErrors(newField('date', []), bounds('2025-01-01', '2025-01-01'))).toEqual({})
    expect(fieldErrors(newField('date', []), bounds(null, '2025-01-01'))).toEqual({})
  })

  it('wants positive whole column widths, or none', () => {
    const width = (value: unknown) => (field: FormField) => {
      ;(field as Extract<FormField, { columns: unknown }>).columns[0].width = value as number
    }
    expect(fieldErrors(newField('table', []), width(0))).toEqual({ 'columns[0].width': ['validation.min'] })
    expect(fieldErrors(newField('table', []), width(null))).toEqual({})
  })

  it('bounds the column count', () => {
    const template = newTemplate('Test')
    const grids = [{ ...template.grids[0], columnCount: 5 as never }]
    expect(errorsOf({ ...template, grids })).toEqual({ 'grids[0].columnCount': ['validation.max'] })
    const columns = (columnCount: number) => [{ ...template.grids[0], columnCount: columnCount as never }]
    expect(errorsOf({ ...template, grids: columns(0) })).toEqual({ 'grids[0].columnCount': ['validation.min'] })
    expect(errorsOf({ ...template, grids: columns(4) })).toEqual({})
  })
})

describe('editorPath', () => {
  it('gives the path back', () => {
    expect(editorPath('grids.0.fields.2.choices')).toBe('grids.0.fields.2.choices')
  })
})

/** Failing validation type by path. */
const typesOf = (field: FormField, change?: (field: FormField) => void) => {
  try {
    templateEditorSchema.validateSync(withField(field, change), { abortEarly: false })
    return {}
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    return Object.fromEntries(
      error.inner.map((inner): [string, string | undefined] => [
        (inner.path ?? '').replace('grids[0].fields[0].', ''),
        inner.type,
      ]),
    )
  }
}

describe('templateEditorSchema rule names and table lines', () => {
  it('names the rules', () => {
    expect(
      typesOf(newField('paragraph', []), (field) => {
        field.labels = { fr: '<p></p>', en: '<p>Texte</p>' }
      }),
    ).toEqual({ 'labels.fr': 'required' })
    expect(
      typesOf(newField('combobox', []), (field) => {
        const choices = (field as Extract<FormField, { choices: unknown }>).choices
        choices[1].id = choices[0].id
      }),
    ).toEqual({ 'choices[1].id': 'unique' })
    expect(
      typesOf(newField('date', []), (field) =>
        Object.assign(field, { minValue: '2025-02-01', maxValue: '2025-01-01' }),
      ),
    ).toEqual({ maxValue: 'afterMin' })
  })

  it('wants text line labels', () => {
    expect(
      typesOf(newField('table', []), (field) => {
        ;(field as Extract<FormField, { lines: unknown }>).lines[0].label = {} as never
      }),
    ).toEqual({ 'lines[0].label': 'typeError' })
  })
})

describe('nodeIdsInError', () => {
  const meeting: FormTemplate = toFormTemplate(meetingTemplate)

  it('maps the form errors to the sections and fields', () => {
    const errors: FieldErrors<TemplateEditorValues> = {}
    const field = meeting.grids[1].fields[1]
    set(errors, 'grids.1.fields.1.labels.fr', { type: 'required' })
    set(errors, 'grids.0.columnCount', { type: 'max' })
    expect(nodeIdsInError(errors, meeting.grids)).toEqual(new Set([meeting.grids[0].id, field.id]))
    expect(hasPropertyErrors(errors)).toBe(false)
    expect(hasPropertyErrors({ documentDateLabels: { fr: { type: 'required' } } })).toBe(true)
  })

  it('has no section or field in error without any grid error', () => {
    expect(nodeIdsInError({}, meeting.grids)).toEqual(new Set())
  })

  it.each(['clientLink', 'usesDraft', 'documentDate'] as const)('flags a %s error as a property error', (key) => {
    expect(hasPropertyErrors({ [key]: { type: 'required' } })).toBe(true)
  })
})
