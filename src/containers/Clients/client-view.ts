import { isValueField } from '@src/form-engine/template-fields'
import type { ClientSystemValues } from '@src/types/client'
import type { DateOnly } from '@src/types/date-only'
import type { FormTemplate } from '@src/types/form-template'

// The client file's summary shows these; the template's `isSystem` flag is not reliable on production nodes. A record
// so that a new system value fails compilation until it is listed.
const SYSTEM_VALUE_KEYS: Record<keyof ClientSystemValues, true> = {
  firstName: true,
  lastName: true,
  gender: true,
  pronoun: true,
  birthDate: true,
  originId: true,
  clientTypeId: true,
  notes: true,
  email: true,
  acceptPublipostage: true,
  mainPhoneNumber: true,
  alternatePhoneNumber: true,
  address: true,
}

/** Calendar age on `on` (birthday reached or not); `null` for a birth date after `on`. */
export const getAge = (birthDate: DateOnly, on: DateOnly): number | null => {
  const [birthYear, birthMonth, birthDay] = birthDate.split('-').map(Number)
  const [year, month, day] = on.split('-').map(Number)
  const age = year - birthYear - (month < birthMonth || (month === birthMonth && day < birthDay) ? 1 : 0)
  return age < 0 ? null : age
}

/** A field of a system value (`mainPhoneNumber.value` belongs to `mainPhoneNumber`). */
export const isSystemValueField = (fieldId: string) => Object.hasOwn(SYSTEM_VALUE_KEYS, fieldId.split('.')[0])

/**
 * The client template reduced to the fields the organism added: no system value, title or paragraph, no empty grid.
 * No grid left: nothing to show.
 */
export const getAddedFieldsTemplate = (template: FormTemplate): FormTemplate => ({
  ...template,
  grids: template.grids
    .map((grid) => ({
      ...grid,
      fields: grid.fields.filter((field) => isValueField(field) && !isSystemValueField(field.id)),
    }))
    .filter((grid) => grid.fields.length > 0),
})
