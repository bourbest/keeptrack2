import type { Client } from './client'

/** A link between two client files, seen from one of them. */
export interface ClientLink {
  id: string
  clientId: string
  otherClientId: string
  /** Null if the other file no longer exists. */
  otherClient: Client | null
  createdOn: Date
}
