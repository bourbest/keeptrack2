import type { Client } from './client'
import type { Passthrough } from './common'
import type { DateOnly } from './date-only'
import type { FieldValues } from './field-value'

export const DOCUMENT_STATUSES = ['draft', 'complete'] as const

export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number]

/** Who created a resource, frozen at creation by the server. */
export interface Author {
  ownerId: string
  authorName: string
  /** Organism role code at creation (see `OrganismRole`); may be a code no longer listed. */
  authorRole: string | null
}

/** A filled form template. Evolution notes are documents of `EVOLUTIVE_NOTE_FORM_ID`. */
export interface ClientDocument extends Author {
  id: string
  formId: string
  /** Null for a template without client link. */
  clientId: string | null
  status: DocumentStatus
  /** For a "creation date" template: the local day of creation (display `createdOn`). */
  documentDate: DateOnly
  values: FieldValues
  isArchived: boolean
  createdOn: Date
  modifiedOn: Date
  passthrough?: Passthrough
}

/** A document before its first save: the server sets the author. */
export type NewClientDocument = Omit<ClientDocument, 'id' | 'createdOn' | 'modifiedOn' | keyof Author>

/** One of the signed-in user's drafts, with its client (null when the template has no client link). */
export interface IncompleteDocument extends ClientDocument {
  client: Client | null
}
