import type { Permission } from '@keeptrack/shared/roles'

/** The signed-in user. */
export interface User {
  id: string
  username: string
  name: string
  firstName: string
  lastName: string
  /** Organism role code (see `OrganismRole`). */
  organismRole: string | null
  permissions: Permission[]
}
