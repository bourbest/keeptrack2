import type { Permission } from '@keeptrack/shared/roles'
import type { Account, BlockedFile } from '@src/types/account'

/** The permissions an account form offers, in display order. The purge comes with `clientFiles.access`. */
export const EDITABLE_PERMISSIONS = [
  'clientFiles.access',
  'clientFiles.readContent',
  'formTemplates.manage',
  'reports.generate',
  'accounts.manage',
] as const satisfies readonly Permission[]

/** The rows that can be checked for archiving or restoring: everyone but the signed-in user. */
export const getSelectableAccountIds = (accounts: readonly Account[], currentUserId: string | undefined) =>
  accounts.filter((account) => account.id !== currentUserId).map((account) => account.id)

/** A manager cannot take away their own right to manage accounts: they would lock themselves out. */
export const isPermissionLocked = (permission: Permission, accountId: string | undefined, currentUserId: string) =>
  permission === 'accounts.manage' && accountId === currentUserId

/** The ids of the client files already blocked for the account, to disable them in the search. */
export const getBlockedClientIds = (blockedFiles: readonly BlockedFile[]): ReadonlySet<string> =>
  new Set(blockedFiles.map((blocked) => blocked.clientId))
