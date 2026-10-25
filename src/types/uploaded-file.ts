import type { Author } from './client-document'
import type { Passthrough } from './common'
import type { DateOnly } from './date-only'

/** A file attached to a client file. */
export interface UploadedFile extends Author {
  id: string
  clientId: string
  name: string
  /** Where the server serves the content, relative to its root. */
  uri: string
  documentDate: DateOnly
  isArchived: boolean
  createdOn: Date
  modifiedOn: Date
  passthrough?: Passthrough
}
