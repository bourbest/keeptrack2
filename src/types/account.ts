import type { Permission } from '@keeptrack/shared/roles'
import type { Client } from './client'
import type { Passthrough } from './common'

/** A user account, as managed by an administrator. */
export interface Account {
  id: string
  username: string
  firstName: string
  lastName: string
  /** Code of the account's role in the organism (see `OrganismRole`). */
  organismRole: string | null
  permissions: Permission[]
  isArchived: boolean
  createdOn: Date
  modifiedOn: Date
  passthrough?: Passthrough
}

export interface AccountFilters {
  search: string
  isArchived: boolean
}

/** A client file the account must not see. */
export interface BlockedFile {
  id: string
  userId: string
  clientId: string
  /** Null if the file no longer exists. */
  client: Client | null
}
