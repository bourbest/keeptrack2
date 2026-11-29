import { isKnownRole, permissionsFromRoles, rolesFromPermissions } from '@keeptrack/shared/roles'
import type { Account, BlockedFile } from '@src/types/account'
import type { Unsaved } from '@src/types/common'
import { toClient } from './client-transform'
import { passthroughOf, toDate, withoutReserved, type DtoRecord } from './dto'

export interface AccountDto extends DtoRecord {
  id?: string
  username: string
  firstName: string
  lastName: string
  organismRole: string | null
  roles: string[]
  isArchived?: boolean
  createdOn?: string
  modifiedOn?: string
  /** Write only; the server hashes it. Optional on update. */
  password?: string
  confirmPassword?: string
}

export interface BlockedFileDto extends DtoRecord {
  id: string
  userId: string
  clientId: string
  client: DtoRecord | null
}

const ACCOUNT_KEYS = [
  'id',
  'username',
  'firstName',
  'lastName',
  'organismRole',
  'roles',
  'isArchived',
  'createdOn',
  'modifiedOn',
]
const OTHER_ROLES = '#otherRoles'

export const toAccount = (dto: AccountDto): Account => {
  const otherRoles = dto.roles.filter((role) => !isKnownRole(role))
  return {
    id: String(dto.id),
    username: dto.username,
    firstName: dto.firstName,
    lastName: dto.lastName,
    organismRole: dto.organismRole ?? null,
    permissions: permissionsFromRoles(dto.roles),
    isArchived: dto.isArchived === true,
    createdOn: toDate(String(dto.createdOn)),
    modifiedOn: toDate(String(dto.modifiedOn)),
    passthrough: { ...passthroughOf(dto, ACCOUNT_KEYS), ...(otherRoles.length ? { [OTHER_ROLES]: otherRoles } : {}) },
  }
}

export const toAccountDto = (account: Account | Unsaved<Account>, password?: string): AccountDto => ({
  ...withoutReserved(account.passthrough),
  ...('id' in account && {
    id: account.id,
    createdOn: account.createdOn.toISOString(),
    modifiedOn: account.modifiedOn.toISOString(),
  }),
  username: account.username,
  firstName: account.firstName,
  lastName: account.lastName,
  organismRole: account.organismRole,
  roles: rolesFromPermissions(account.permissions, account.passthrough?.[OTHER_ROLES] as string[] | undefined),
  isArchived: account.isArchived,
  ...(password && { password, confirmPassword: password }),
})

export const toBlockedFile = (dto: BlockedFileDto): BlockedFile => ({
  id: dto.id,
  userId: dto.userId,
  clientId: dto.clientId,
  client: dto.client && toClient(dto.client),
})
