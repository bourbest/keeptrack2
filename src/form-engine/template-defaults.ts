import { today } from '@src/types/date-only'
import type { AddressValue, FieldValue, FieldValues, TableValue } from '@src/types/field-value'
import type { FormTemplate, TableField } from '@src/types/form-template'
import { getPath, getValueFields, setPath, type ValueField } from './template-fields'

const emptyAddress = (): AddressValue => ({ civicNumber: '', streetName: '', app: '', city: '', postalCode: '' })

/** Every cell, archived lines and columns included, as the old app built it. */
const emptyTable = (field: TableField): TableValue =>
  Object.fromEntries(
    field.lines.map((line) => [line.id, Object.fromEntries(field.columns.map((column) => [column.id, '']))]),
  )

export const getFieldDefault = (field: ValueField): FieldValue => {
  switch (field.controlType) {
    case 'checkbox':
      return false
    case 'checkbox-list':
      return []
    case 'date':
      return field.useCurrentDateAsDefaultValue ? today() : null
    case 'address':
      return emptyAddress()
    case 'table':
      return emptyTable(field)
    default:
      return ''
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** `value` with the missing keys of `defaults` filled in, one level per call. */
const mergeUnder = (defaults: Record<string, unknown>, value: Record<string, unknown>) => {
  const merged: Record<string, unknown> = { ...defaults, ...value }
  for (const [key, inner] of Object.entries(defaults))
    if (isRecord(inner) && isRecord(value[key])) merged[key] = { ...inner, ...value[key] }
  return merged
}

/**
 * The template's defaults with `values` on top: fields added to the template after a document was saved get their
 * default, old partial addresses and tables are completed. A `null` is kept for a date (an empty date), replaced for
 * any other type.
 */
export const getDefaultValues = (template: FormTemplate, values: FieldValues = {}): FieldValues => {
  const result = structuredClone(values)
  for (const field of getValueFields(template)) {
    const value = getPath(result, field.id)
    const fallback = getFieldDefault(field)
    if (value === undefined || (value === null && field.controlType !== 'date')) setPath(result, field.id, fallback)
    else if (isRecord(fallback) && isRecord(value)) setPath(result, field.id, mergeUnder(fallback, value))
  }
  return result
}
