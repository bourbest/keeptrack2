import { isPageError } from '@src/errors/http-error'
import type { Account, AccountFilters, BlockedFile } from '@src/types/account'
import type { PageRequest, Unsaved } from '@src/types/common'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toClient } from './client-api'
import { pageQuery, passthroughOf, toDate, toPage, withoutReserved, type DtoRecord, type PageDto } from './dto'
import { http } from './http'
import { accountQueryKeys } from './query-keys'
import { isKnownRole, permissionsFromRoles, rolesFromPermissions } from './roles'

interface AccountDto extends DtoRecord {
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

interface BlockedFileDto extends DtoRecord {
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

const getAccounts = async (filters: AccountFilters, page: PageRequest, signal: AbortSignal) =>
  toPage(
    await http.get<PageDto<AccountDto>>('/accounts', {
      query: { contains: filters.search.trim() || null, isArchived: filters.isArchived, ...pageQuery(page) },
      signal,
    }),
    toAccount,
  )

interface SaveAccountVariables {
  account: Account | Unsaved<Account>
  /** Required on creation; on update, changes the password when given. */
  password?: string
}

const saveAccount = async ({ account, password }: SaveAccountVariables) => {
  const dto = toAccountDto(account, password)
  return toAccount(
    'id' in account
      ? await http.put<AccountDto>(`/accounts/${account.id}`, dto)
      : await http.post<AccountDto>('/accounts', dto),
  )
}

export const useGetAccounts = (filters: AccountFilters, page: PageRequest) =>
  useQuery({
    queryKey: accountQueryKeys.list(filters, page),
    queryFn: ({ signal }) => getAccounts(filters, page, signal),
    placeholderData: keepPreviousData,
  })

export const useGetAccount = (accountId: string) =>
  useQuery({
    queryKey: accountQueryKeys.item(accountId),
    queryFn: async ({ signal }) => toAccount(await http.get<AccountDto>(`/accounts/${accountId}`, { signal })),
    throwOnError: isPageError,
  })

export const useSaveAccount = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveAccount,
    meta: { inlineError: true },
    onSuccess: async (account) => {
      queryClient.setQueryData(accountQueryKeys.item(account.id), account)
      await queryClient.invalidateQueries({ queryKey: accountQueryKeys.lists() })
    },
  })
}

/** An archived account can no longer sign in. */
const useSetAccountsArchived = (action: 'archive' | 'restore') => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (accountIds: string[]) => http.post<void>(`/accounts/${action}`, accountIds),
    meta: { success: action === 'archive' ? 'accounts.archived' : 'accounts.restored' },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: accountQueryKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: [...accountQueryKeys.all, 'item'] }),
      ]),
  })
}

export const useArchiveAccounts = () => useSetAccountsArchived('archive')

export const useRestoreAccounts = () => useSetAccountsArchived('restore')

export const useGetBlockedFiles = (accountId: string) =>
  useQuery({
    queryKey: accountQueryKeys.blockedFiles(accountId),
    queryFn: async ({ signal }) =>
      (await http.get<BlockedFileDto[]>(`/accounts/${accountId}/blocked-files`, { signal })).map(toBlockedFile),
  })

// The blocked user's session keeps its list until they sign in again (it is in the old server's JWT).
export const useBlockFile = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ accountId, clientId }: { accountId: string; clientId: string }) =>
      http.post(`/accounts/${accountId}/blocked-files`, { userId: accountId, clientId }),
    meta: { inlineError: true },
    onSuccess: (_data, { accountId }) =>
      queryClient.invalidateQueries({ queryKey: accountQueryKeys.blockedFiles(accountId) }),
  })
}

export const useUnblockFiles = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ accountId, blockedFileIds }: { accountId: string; blockedFileIds: string[] }) =>
      http.delete(`/accounts/${accountId}/blocked-files`, blockedFileIds),
    meta: { success: 'accounts.filesUnblocked' },
    onSuccess: (_data, { accountId }) =>
      queryClient.invalidateQueries({ queryKey: accountQueryKeys.blockedFiles(accountId) }),
  })
}
