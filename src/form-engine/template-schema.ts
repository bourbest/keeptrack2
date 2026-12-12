import type { ValidationMessage } from '@src/i18n/yup-locale'
import { isDateOnly, type DateOnly } from '@src/types/date-only'
import type { FieldValues, TableValue } from '@src/types/field-value'
import type { Choice, DateField, FormTemplate } from '@src/types/form-template'
import {
  array,
  boolean,
  isSchema,
  lazy,
  mixed,
  object,
  string,
  type AnySchema,
  type Lazy,
  type ObjectSchema,
} from 'yup'
import { isRichTextEmpty } from './rich-text-html'
import { getFieldDefault } from './template-defaults'
import { getPath, getValueFields, VALUES_KEY, type ValueField } from './template-fields'

// The old server's rules (`getValidationsForField`), checked the same way whatever the document status: required,
// maxLength, oneOf (archived choices included), date bounds. Stricter on two points that the server accepts: an empty
// required checkbox list, and an empty rich text (`<p><br></p>`). The format rules the old app did not have (postal
// code, the `fieldSchemas` of the client file: email, phones) skip a value left as stored: a legacy value stays
// saveable as is, a typed one is checked.

export interface TemplateFormValues {
  [VALUES_KEY]: FieldValues
}

const REQUIRED = { key: 'validation.required' } satisfies ValidationMessage
const INVALID = { key: 'validation.invalid' } satisfies ValidationMessage

/**
 * Canadian, letters in use only, the space optional (@if/frontend-core `validCanadianPostalCode`). The old server
 * checked nothing; the old form limited it to 7 characters.
 */
const POSTAL_CODE = /^[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTV-Z] ?\d[ABCEGHJKLMNPRSTV-Z]\d$/i

/** A field's schema: lazy when a stored value escapes its format rules. */
type FieldSchema = AnySchema | Lazy<unknown>

/** `schema`, then `format` but on the `stored` value (none: a new entry, every value checked). */
const formatUnlessStored = (schema: AnySchema, format: AnySchema, stored: unknown): FieldSchema =>
  stored === undefined ? schema.concat(format) : lazy((value) => (value === stored ? schema : schema.concat(format)))

const postalCode = string().matches(POSTAL_CODE, {
  message: { key: 'validation.postalCode' } satisfies ValidationMessage,
  excludeEmptyString: true,
})

/** Required means "not blank", as on the server. */
const text = (required: boolean, maxLength?: number | null) => {
  let schema = string().default('')
  if (required) schema = schema.test('required', REQUIRED, (value) => !!value?.trim())
  return maxLength ? schema.max(maxLength) : schema
}

const choiceIds = (choices: Choice[]) => new Set(choices.map((choice) => choice.id))

const date = (field: DateField) => {
  const { required, minValue, maxValue } = field
  return mixed<DateOnly>((value): value is DateOnly => isDateOnly(value))
    .nullable()
    .default(() => getFieldDefault(field) as DateOnly | null)
    .test('required', REQUIRED, (value) => !required || !!value)
    .test('min', { key: 'validation.dateMin' }, (value) => !value || !minValue || value >= minValue)
    .test('max', { key: 'validation.dateMax' }, (value) => !value || !maxValue || value <= maxValue)
}

/** `stored`: the field's stored value, when editing. */
const fieldSchema = (field: ValueField, stored: unknown): AnySchema => {
  switch (field.controlType) {
    case 'input':
    case 'textarea':
      return text(field.required, field.maxLength)
    case 'rich-text':
      return string()
        .default('')
        .test('required', REQUIRED, (value) => !field.required || !isRichTextEmpty(value))
    case 'checkbox':
      return boolean().default(false)
    case 'checkbox-list': {
      const ids = choiceIds(field.choices)
      const schema = array(string().defined())
        .default(() => [])
        .test('oneOf', INVALID, (value) => !value || value.every((id) => ids.has(id)))
      return field.required ? schema.min(1, REQUIRED) : schema
    }
    case 'radio-list':
    case 'combobox': {
      const ids = choiceIds(field.choices)
      return text(field.required).test('oneOf', INVALID, (value) => !value || ids.has(value))
    }
    case 'date':
      return date(field)
    case 'address':
      return object({
        civicNumber: text(field.required),
        streetName: text(field.required),
        app: text(false),
        city: text(field.required),
        postalCode: formatUnlessStored(
          text(field.required),
          postalCode,
          (stored as Partial<Record<string, unknown>> | null | undefined)?.postalCode,
        ),
      })
    case 'table':
      return mixed<TableValue>().default(() => getFieldDefault(field) as TableValue)
  }
}

interface ShapeTree {
  [key: string]: FieldSchema | ShapeTree
}

const toObjectSchema = (tree: ShapeTree): AnySchema =>
  object(
    Object.fromEntries(
      Object.entries(tree).map(([key, node]) => [key, isSchema(node) ? node : toObjectSchema(node as ShapeTree)]),
    ),
  )

/**
 * The yup schema of a template's values, under `values`; a dotted field id is a nested object. Titles and paragraphs
 * have no value. `fieldSchemas` adds format rules to fields by id (an email, a phone number), concatenated to the
 * generated schema. `stored`: the values being edited, whose format rules skip a value left as stored. Memoize it:
 * `FormContainer` rebuilds its resolver when the schema changes.
 */
export const getTemplateSchema = (
  template: FormTemplate,
  fieldSchemas: Record<string, AnySchema> = {},
  stored: FieldValues = {},
): ObjectSchema<TemplateFormValues> => {
  const tree: ShapeTree = {}
  for (const field of getValueFields(template)) {
    const keys = field.id.split('.')
    const last = keys.pop()!
    let node = tree
    for (const key of keys) {
      const next = node[key]
      node = (next && !isSchema(next) ? next : (node[key] = {})) as ShapeTree
    }
    const value = getPath(stored, field.id)
    const extra = fieldSchemas[field.id]
    node[last] = extra ? formatUnlessStored(fieldSchema(field, value), extra, value) : fieldSchema(field, value)
  }
  return object({ [VALUES_KEY]: toObjectSchema(tree) }) as unknown as ObjectSchema<TemplateFormValues>
}
