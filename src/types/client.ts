import type { Passthrough } from './common'
import type { DateOnly } from './date-only'
import type { AddressValue, FieldValues } from './field-value'

export interface PhoneNumber {
  value: string
  /** Choice id of the client template's `…PhoneNumber.messageOption` combobox, `''` when unset. */
  messageOption: string
}

/**
 * Values of the system fields of the client template (`CLIENT_FORM_ID`). Choice fields hold a choice id (`''` when
 * unset); their labels come from the template, in the current language.
 */
export interface ClientSystemValues {
  firstName: string
  lastName: string
  gender: string
  pronoun: string
  birthDate: DateOnly | null
  originId: string
  clientTypeId: string
  /** HTML (rich text). */
  notes: string
  email: string
  acceptPublipostage: boolean
  mainPhoneNumber: PhoneNumber
  alternatePhoneNumber: PhoneNumber
  address: AddressValue
}

/** A client file: an instance of the client template, like a document is an instance of its template. */
export interface Client {
  id: string
  isArchived: boolean
  createdOn: Date
  modifiedOn: Date
  /** Last change of `acceptPublipostage`, set by the server. */
  acceptPublipostageModifiedOn: Date | null
  /** System values plus those of the fields added to the client template. */
  values: ClientSystemValues & FieldValues
}

export interface ClientFilters {
  /** Starts the client's "first name last name", ignoring case and accents. */
  search: string
  isArchived: boolean
}

/** A client file not modified for 7 years (itself, its documents and its files): candidate for the purge. */
export interface PurgeCandidate {
  id: string
  firstName: string
  lastName: string
  gender: string
  clientTypeId: string
  createdOn: Date
  lastModifiedOn: Date
  passthrough?: Passthrough
}
