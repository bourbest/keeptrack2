import type { ClientDocument, IncompleteDocument, NewClientDocument } from '@src/types/client-document'
import { dateOnlyFromIso, dateOnlyToIso } from '@src/types/date-only'
import { toClient } from './client-transform'
import { fromDtoValues, passthroughOf, toDate, withoutReserved, type DtoRecord } from './dto'

export interface ClientDocumentDto extends DtoRecord {
  id?: string
  formId: string
  clientId?: string | null
  status: 'DRAFT' | 'COMPLETE'
  documentDate: string
  values: DtoRecord
  ownerId?: string
  authorName?: string
  authorRole?: string | null
  isArchived?: boolean
  createdOn?: string
  modifiedOn?: string
}

export interface IncompleteDocumentDto extends ClientDocumentDto {
  client: DtoRecord | null
}

const DOCUMENT_KEYS = [
  'id',
  'formId',
  'clientId',
  'status',
  'documentDate',
  'values',
  'ownerId',
  'authorName',
  'authorRole',
  'isArchived',
  'createdOn',
  'modifiedOn',
]

export const toClientDocument = (dto: ClientDocumentDto): ClientDocument => ({
  id: String(dto.id),
  formId: dto.formId,
  clientId: dto.clientId ?? null,
  status: dto.status === 'DRAFT' ? 'draft' : 'complete',
  documentDate: dateOnlyFromIso(dto.documentDate),
  values: fromDtoValues(dto.values),
  ownerId: String(dto.ownerId),
  authorName: dto.authorName ?? '',
  authorRole: dto.authorRole ?? null,
  isArchived: dto.isArchived === true,
  createdOn: toDate(String(dto.createdOn)),
  modifiedOn: toDate(String(dto.modifiedOn)),
  passthrough: passthroughOf(dto, DOCUMENT_KEYS),
})

export const toIncompleteDocument = ({ client, ...dto }: IncompleteDocumentDto): IncompleteDocument => ({
  ...toClientDocument(dto),
  client: client && toClient(client),
})

// The author is sent back as read: the server keeps the body (`replaceOne`), it only sets the author on creation.
export const toClientDocumentDto = (document: ClientDocument | NewClientDocument): ClientDocumentDto => ({
  ...withoutReserved(document.passthrough),
  ...('id' in document && {
    id: document.id,
    ownerId: document.ownerId,
    authorName: document.authorName,
    authorRole: document.authorRole,
    createdOn: document.createdOn.toISOString(),
    modifiedOn: document.modifiedOn.toISOString(),
  }),
  formId: document.formId,
  clientId: document.clientId,
  status: document.status === 'draft' ? 'DRAFT' : 'COMPLETE',
  documentDate: dateOnlyToIso(document.documentDate),
  values: document.values,
  isArchived: document.isArchived,
})
