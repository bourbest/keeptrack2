export const PERMISSIONS = [
  'clientFiles.access',
  'clientFiles.readContent',
  'clientFiles.purge',
  'formTemplates.manage',
  'reports.generate',
  'accounts.manage',
] as const

/** What an account may do. The frontend only checks permissions, never roles. */
export type Permission = (typeof PERMISSIONS)[number]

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
