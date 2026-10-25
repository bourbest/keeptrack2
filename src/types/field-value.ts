import type { DateOnly } from './date-only'

export interface AddressValue {
  civicNumber: string
  streetName: string
  app: string
  city: string
  postalCode: string
}

/** A table field's cells: `{ [lineId]: { [columnId]: text } }`. */
export type TableValue = Record<string, Record<string, string>>

/**
 * The value of one form field: text (input, textarea, rich text as HTML, choice id of a radio list or combobox), boolean
 * (checkbox), day (date), choice ids (checkbox list), address or table. `null` for an empty date.
 */
export type FieldValue = string | boolean | DateOnly | null | string[] | AddressValue | TableValue

/**
 * Values of a document or a client, by field id. A dotted id (`mainPhoneNumber.value`) is a nested value
 * (`{ mainPhoneNumber: { value } }`), as the old app stored it.
 */
export interface FieldValues {
  [fieldId: string]: FieldValue | FieldValues | undefined
}
