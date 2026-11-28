import { isPageError } from '@src/errors/http-error'
import type { Client, ClientFilters, ClientSystemValues, PurgeCandidate } from '@src/types/client'
import type { Page, PageRequest, Unsaved } from '@src/types/common'
import type { AddressValue, FieldValues } from '@src/types/field-value'
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { downloadBlob } from './download-blob'
import {
  fromDtoValues,
  pageQuery,
  passthroughOf,
  toDate,
  toNullableDate,
  toPage,
  type DtoRecord,
  type PageDto,
} from './dto'
import { http } from './http'
import {
  accountQueryKeys,
  clientLinkQueryKeys,
  clientQueryKeys,
  documentQueryKeys,
  notificationQueryKeys,
  subscriptionQueryKeys,
  uploadedFileQueryKeys,
} from './query-keys'

// The old server stores a client flat: its metadata and the values of the client template's fields side by side.

interface ClientDto extends DtoRecord {
  id?: string
  isArchived?: boolean
  createdOn?: string
  modifiedOn?: string
  acceptPublipostageModifiedOn?: string | null
}

interface PurgeCandidateDto extends DtoRecord {
  id: string
  firstName?: string
  lastName?: string
  gender?: string
  clientTypeId?: string
  createdOn: string
  maxModificationDate: string
}

const CLIENT_META_KEYS = ['id', 'isArchived', 'createdOn', 'modifiedOn', 'acceptPublipostageModifiedOn']
// Added by the server on reads: `clientType` is its French label of `clientTypeId` (the label is resolved from the
// client template, in the current language), `fullName` its search key.
const SERVER_COMPUTED_KEYS = ['clientType', 'fullName']

const EMPTY_ADDRESS: AddressValue = { civicNumber: '', streetName: '', app: '', city: '', postalCode: '' }

export const SYSTEM_DEFAULTS: ClientSystemValues = {
  firstName: '',
  lastName: '',
  gender: '',
  pronoun: '',
  birthDate: null,
  originId: '',
  clientTypeId: '',
  notes: '',
  email: '',
  acceptPublipostage: false,
  mainPhoneNumber: { value: '', messageOption: '' },
  alternatePhoneNumber: { value: '', messageOption: '' },
  address: EMPTY_ADDRESS,
}

const withSystemDefaults = (values: FieldValues): ClientSystemValues & FieldValues => {
  const merged = { ...SYSTEM_DEFAULTS, ...values } as ClientSystemValues & FieldValues
  // Nested system values may be partial in old data.
  merged.mainPhoneNumber = { ...SYSTEM_DEFAULTS.mainPhoneNumber, ...merged.mainPhoneNumber }
  merged.alternatePhoneNumber = { ...SYSTEM_DEFAULTS.alternatePhoneNumber, ...merged.alternatePhoneNumber }
  merged.address = { ...EMPTY_ADDRESS, ...merged.address }
  return merged
}

export const toClient = (dto: ClientDto): Client => ({
  id: String(dto.id),
  isArchived: dto.isArchived === true,
  createdOn: toDate(String(dto.createdOn)),
  modifiedOn: toDate(String(dto.modifiedOn)),
  acceptPublipostageModifiedOn: toNullableDate(dto.acceptPublipostageModifiedOn),
  values: withSystemDefaults(fromDtoValues(passthroughOf(dto, [...CLIENT_META_KEYS, ...SERVER_COMPUTED_KEYS]))),
})

export const toClientDto = (client: Client | Unsaved<Client>): ClientDto => ({
  ...client.values,
  ...('id' in client && {
    id: client.id,
    createdOn: client.createdOn.toISOString(),
    modifiedOn: client.modifiedOn.toISOString(),
  }),
  isArchived: client.isArchived,
  acceptPublipostageModifiedOn: client.acceptPublipostageModifiedOn?.toISOString() ?? null,
})

export const toPurgeCandidate = (dto: PurgeCandidateDto): PurgeCandidate => ({
  id: dto.id,
  firstName: dto.firstName ?? '',
  lastName: dto.lastName ?? '',
  gender: dto.gender ?? '',
  clientTypeId: dto.clientTypeId ?? '',
  createdOn: toDate(dto.createdOn),
  lastModifiedOn: toDate(dto.maxModificationDate),
  passthrough: passthroughOf(dto, [
    'id',
    'firstName',
    'lastName',
    'gender',
    'clientTypeId',
    'createdOn',
    'maxModificationDate',
  ]),
})

const getClients = async (filters: ClientFilters, page: PageRequest, signal: AbortSignal) =>
  toPage(
    await http.get<PageDto<ClientDto>>('/client-files', {
      query: { contains: filters.search.trim() || null, isArchived: filters.isArchived, ...pageQuery(page) },
      signal,
    }),
    toClient,
  )

const getClient = async (clientId: string, signal: AbortSignal) =>
  toClient(await http.get<ClientDto>(`/client-files/${clientId}`, { signal }))

const saveClient = async (client: Client | Unsaved<Client>) => {
  const dto = toClientDto(client)
  return toClient(
    'id' in client
      ? await http.put<ClientDto>(`/client-files/${client.id}`, dto)
      : await http.post<ClientDto>('/client-files', dto),
  )
}

/** Paginated, sorted by full name; blocked files are left out by the server. */
export const useGetClients = (filters: ClientFilters, page: PageRequest) =>
  useQuery({
    queryKey: clientQueryKeys.list(filters, page),
    queryFn: ({ signal }) => getClients(filters, page, signal),
    placeholderData: keepPreviousData,
  })

const SEARCH_RESULT_COUNT = 10

const fullNameOf = (client: Client) => `${client.values.firstName} ${client.values.lastName}`

/**
 * Active and archived files: the old server filters one or the other (`isArchived=false` by default), so both are
 * asked, then merged in full name order.
 */
const searchAllClients = async (search: string, signal: AbortSignal): Promise<Page<Client>> => {
  const page: PageRequest = { page: 1, pageSize: SEARCH_RESULT_COUNT }
  const [active, archived] = await Promise.all([
    getClients({ search, isArchived: false }, page, signal),
    getClients({ search, isArchived: true }, page, signal),
  ])
  return {
    totalCount: active.totalCount + archived.totalCount,
    items: [...active.items, ...archived.items]
      .sort((a, b) => fullNameOf(a).localeCompare(fullNameOf(b), 'fr', { sensitivity: 'base' }))
      .slice(0, SEARCH_RESULT_COUNT),
  }
}

/**
 * The first files whose full name starts with `search`, open to every account (quick entry); disabled while `search`
 * is empty, like the old app's search. Active files only, unless `includeArchived` (a file to block).
 */
export const useSearchClients = (search: string, { includeArchived = false } = {}) => {
  const filters: ClientFilters = { search: search.trim(), isArchived: false }
  const page: PageRequest = { page: 1, pageSize: SEARCH_RESULT_COUNT }
  return useQuery({
    queryKey: includeArchived ? clientQueryKeys.searchAll(filters.search) : clientQueryKeys.list(filters, page),
    queryFn: ({ signal }) =>
      includeArchived ? searchAllClients(filters.search, signal) : getClients(filters, page, signal),
    enabled: filters.search !== '',
    placeholderData: keepPreviousData,
  })
}

/** Disabled while `clientId` is unknown. */
export const useGetClient = (clientId: string | undefined) =>
  useQuery({
    queryKey: clientQueryKeys.item(clientId ?? ''),
    queryFn: ({ signal }) => getClient(clientId!, signal),
    enabled: !!clientId,
    throwOnError: isPageError,
  })

/** The clients the signed-in user follows. */
export const useGetMyClients = () =>
  useQuery({
    queryKey: clientQueryKeys.mine(),
    queryFn: async ({ signal }) => (await http.get<ClientDto[]>('/my-clients', { signal })).map(toClient),
  })

/** Creates the client without `id`, updates it otherwise. */
export const useSaveClient = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveClient,
    meta: { inlineError: true },
    onSuccess: async (client) => {
      queryClient.setQueryData(clientQueryKeys.item(client.id), client)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: clientQueryKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: clientQueryKeys.mine() }),
        // Links show the other client's name.
        queryClient.invalidateQueries({ queryKey: clientLinkQueryKeys.all }),
      ])
    },
  })
}

// Archiving also deletes the clients' subscriptions on the server.
const useSetClientsArchived = (action: 'archive' | 'restore') => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (clientIds: string[]) => http.post<void>(`/client-files/${action}`, clientIds),
    meta: { success: action === 'archive' ? 'clients.archived' : 'clients.restored' },
    onSuccess: (_data, clientIds) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: clientQueryKeys.lists() }),
        ...clientIds.map((clientId) => queryClient.invalidateQueries({ queryKey: clientQueryKeys.item(clientId) })),
        queryClient.invalidateQueries({ queryKey: clientQueryKeys.mine() }),
        queryClient.invalidateQueries({ queryKey: subscriptionQueryKeys.all }),
      ]),
  })
}

export const useArchiveClients = () => useSetClientsArchived('archive')

export const useRestoreClients = () => useSetClientsArchived('restore')

// A deleted client takes along its documents, files, notifications, links (both ends), blocks and subscriptions.
const invalidateDeletedClients = async (queryClient: QueryClient, clientIds: string[]) => {
  for (const clientId of clientIds) {
    queryClient.removeQueries({ queryKey: clientQueryKeys.item(clientId) })
    queryClient.removeQueries({ queryKey: documentQueryKeys.byClient(clientId) })
    queryClient.removeQueries({ queryKey: uploadedFileQueryKeys.byClient(clientId) })
  }
  await Promise.all(
    [
      clientQueryKeys.all,
      subscriptionQueryKeys.all,
      clientLinkQueryKeys.all,
      notificationQueryKeys.unread(),
      documentQueryKeys.myIncomplete(),
      accountQueryKeys.blockedFilesOfAll(),
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  )
}

export const useDeleteClients = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (clientIds: string[]) => http.delete('/client-files', clientIds),
    meta: { success: 'clients.deleted' },
    onSuccess: (_data, clientIds) => invalidateDeletedClients(queryClient, clientIds),
  })
}

/** Client files untouched for 7 years (file, documents, uploaded files). */
export const useGetPurgeCandidates = () =>
  useQuery({
    queryKey: clientQueryKeys.purgeCandidates(),
    queryFn: async ({ signal }) =>
      (await http.get<PurgeCandidateDto[]>('/purge-client-files', { signal })).map(toPurgeCandidate),
  })

/**
 * Deletes every purge candidate; resolves the purged files. The server recomputes the candidates: the toast counts
 * what it deleted. The page shows the error.
 */
export const usePurgeClients = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => (await http.post<PurgeCandidateDto[]>('/purge-client-files')).map(toPurgeCandidate),
    meta: { success: 'purge.purged', countResult: true, inlineError: true },
    onSuccess: (purged) =>
      invalidateDeletedClients(
        queryClient,
        purged.map((client) => client.id),
      ),
  })
}

/** Downloads the active clients as a spreadsheet. */
export const useExportClients = () =>
  useMutation({
    mutationFn: async () => downloadBlob(await http.getBlob('/reports/client-list'), 'participants.xlsx'),
  })
