// The old server's roles, stored on the account, and the permissions the frontend checks instead.

/** Role names as stored on `UserAccount.roles`. */
export const ROLES = {
  access: 'canCreateClientFiles',
  readContent: 'canInteractWithClient',
  forms: 'formsManager',
  reports: 'statsProducer',
  accounts: 'usersManager',
} as const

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

const PERMISSIONS_BY_ROLE: Record<string, Permission[]> = {
  // The purge has no role of its own: whoever creates client files may purge them.
  [ROLES.access]: ['clientFiles.access', 'clientFiles.purge'],
  [ROLES.readContent]: ['clientFiles.readContent'],
  [ROLES.forms]: ['formTemplates.manage'],
  [ROLES.reports]: ['reports.generate'],
  [ROLES.accounts]: ['accounts.manage'],
}

const ROLE_BY_PERMISSION: Partial<Record<Permission, string>> = {
  'clientFiles.access': ROLES.access,
  'clientFiles.readContent': ROLES.readContent,
  'formTemplates.manage': ROLES.forms,
  'reports.generate': ROLES.reports,
  'accounts.manage': ROLES.accounts,
}

export const isKnownRole = (role: string) => role in PERMISSIONS_BY_ROLE

export const permissionsFromRoles = (roles: readonly string[]): Permission[] => [
  ...new Set(roles.flatMap((role) => PERMISSIONS_BY_ROLE[role] ?? [])),
]

/** `otherRoles`: roles the frontend does not know, kept as they were. */
export const rolesFromPermissions = (permissions: readonly Permission[], otherRoles: readonly string[] = []) => [
  ...new Set([...permissions.flatMap((permission) => ROLE_BY_PERMISSION[permission] ?? []), ...otherRoles]),
]
