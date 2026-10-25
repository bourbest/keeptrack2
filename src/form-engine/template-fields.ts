import type { FieldValues } from '@src/types/field-value'
import type { FormField, FormTemplate, ParagraphField, TitleField } from '@src/types/form-template'

/** A field that holds a value; titles and paragraphs are layout only. */
export type ValueField = Exclude<FormField, TitleField | ParagraphField>

/** Template values live under this key in every form the engine renders (see `TemplateForm`). */
export const VALUES_KEY = 'values'

export const isValueField = (field: FormField): field is ValueField =>
  field.controlType !== 'title' && field.controlType !== 'paragraph'

export const getValueFields = (template: FormTemplate): ValueField[] =>
  template.grids.flatMap((grid) => grid.fields).filter(isValueField)

/** The form path of a field's value: `values.<id>`, the id's dots meaning nesting as in the stored values. */
export const valuePath = (field: FormField) => `${VALUES_KEY}.${field.id}`

export const getPath = (values: FieldValues, path: string): unknown =>
  path.split('.').reduce<unknown>((value, key) => (value as FieldValues | undefined)?.[key], values)

/** Sets a dotted path, creating plain objects (never arrays) on the way. */
export const setPath = (values: FieldValues, path: string, value: unknown) => {
  const keys = path.split('.')
  const last = keys.pop()!
  let target = values
  for (const key of keys) {
    const next = target[key]
    target = (
      typeof next === 'object' && next !== null && !Array.isArray(next) ? next : (target[key] = {})
    ) as FieldValues
  }
  target[last] = value as FieldValues[string]
}
