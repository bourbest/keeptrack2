import type { Permission } from '@src/types/user'

// The old server's roles, stored on the account, and the permissions the frontend checks instead.

const PERMISSIONS_BY_ROLE: Record<string, Permission[]> = {
  // The purge has no role of its own: whoever creates client files may purge them.
  canCreateClientFiles: ['clientFiles.access', 'clientFiles.purge'],
  canInteractWithClient: ['clientFiles.readContent'],
  formsManager: ['formTemplates.manage'],
  statsProducer: ['reports.generate'],
  usersManager: ['accounts.manage'],
}

const ROLE_BY_PERMISSION: Partial<Record<Permission, string>> = {
  'clientFiles.access': 'canCreateClientFiles',
  'clientFiles.readContent': 'canInteractWithClient',
  'formTemplates.manage': 'formsManager',
  'reports.generate': 'statsProducer',
  'accounts.manage': 'usersManager',
}

export const isKnownRole = (role: string) => role in PERMISSIONS_BY_ROLE

export const permissionsFromRoles = (roles: readonly string[]): Permission[] => [
  ...new Set(roles.flatMap((role) => PERMISSIONS_BY_ROLE[role] ?? [])),
]

/** `otherRoles`: roles the frontend does not know, kept as they were. */
export const rolesFromPermissions = (permissions: readonly Permission[], otherRoles: readonly string[] = []) => [
  ...new Set([...permissions.flatMap((permission) => ROLE_BY_PERMISSION[permission] ?? []), ...otherRoles]),
]
