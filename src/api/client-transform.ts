import type { Client, ClientSystemValues, PurgeCandidate } from '@src/types/client'
import type { Page, Unsaved } from '@src/types/common'
import type { AddressValue, FieldValues } from '@src/types/field-value'
import { fromDtoValues, passthroughOf, toDate, toNullableDate, type DtoRecord } from './dto'

// The old server stores a client flat: its metadata and the values of the client template's fields side by side.

export interface ClientDto extends DtoRecord {
  id?: string
  isArchived?: boolean
  createdOn?: string
  modifiedOn?: string
  acceptPublipostageModifiedOn?: string | null
}

export interface PurgeCandidateDto extends DtoRecord {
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

export const SEARCH_RESULT_COUNT = 10

export const fullNameOf = (client: Client) => `${client.values.firstName} ${client.values.lastName}`

/** The first `SEARCH_RESULT_COUNT` of the active and archived results together, in full name order. */
export const mergeSearchResults = (active: Page<Client>, archived: Page<Client>): Page<Client> => ({
  totalCount: active.totalCount + archived.totalCount,
  items: [...active.items, ...archived.items]
    .sort((a, b) => fullNameOf(a).localeCompare(fullNameOf(b), 'fr', { sensitivity: 'base' }))
    .slice(0, SEARCH_RESULT_COUNT),
})
