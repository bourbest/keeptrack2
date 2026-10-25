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

export interface User {
  id: string
  name: string
  firstName: string
  lastName: string
  email: string
  permissions: Permission[]
}
