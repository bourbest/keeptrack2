import { isPageError } from '@src/errors/http-error'
import type { ClientDocument, IncompleteDocument, NewClientDocument } from '@src/types/client-document'
import { dateOnlyFromIso, dateOnlyToIso } from '@src/types/date-only'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toClient } from './client-api'
import { fromDtoValues, passthroughOf, toDate, toItems, withoutReserved, type DtoRecord, type PageDto } from './dto'
import { http } from './http'
import { clientQueryKeys, documentQueryKeys } from './query-keys'

interface ClientDocumentDto extends DtoRecord {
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

interface IncompleteDocumentDto extends ClientDocumentDto {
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

const saveDocument = async (document: ClientDocument | NewClientDocument) => {
  const dto = toClientDocumentDto(document)
  return toClientDocument(
    'id' in document
      ? await http.put<ClientDocumentDto>(`/client-documents/${document.id}`, dto)
      : await http.post<ClientDocumentDto>('/client-documents', dto),
  )
}

const invalidateDocumentLists = (queryClient: QueryClient, clientId: string | null) =>
  Promise.all([
    clientId && queryClient.invalidateQueries({ queryKey: documentQueryKeys.byClient(clientId) }),
    queryClient.invalidateQueries({ queryKey: documentQueryKeys.myIncomplete() }),
    queryClient.invalidateQueries({ queryKey: clientQueryKeys.purgeCandidates() }),
  ])

/** A client's documents, evolution notes included. Without `clientFiles.readContent`, the user's own only. */
export const useGetClientDocuments = (clientId: string) =>
  useQuery({
    queryKey: documentQueryKeys.byClient(clientId),
    queryFn: async ({ signal }) =>
      toItems(
        await http.get<PageDto<ClientDocumentDto>>('/client-documents', { query: { clientId }, signal }),
        toClientDocument,
      ),
  })

export const useGetDocument = (documentId: string) =>
  useQuery({
    queryKey: documentQueryKeys.item(documentId),
    queryFn: async ({ signal }) =>
      toClientDocument(await http.get<ClientDocumentDto>(`/client-documents/${documentId}`, { signal })),
    throwOnError: isPageError,
  })

/** The signed-in user's drafts, with their client. */
export const useGetMyIncompleteDocuments = () =>
  useQuery({
    queryKey: documentQueryKeys.myIncomplete(),
    queryFn: async ({ signal }) =>
      (await http.get<IncompleteDocumentDto[]>('/client-documents/my-incomplete/list', { signal })).map(
        toIncompleteDocument,
      ),
  })

/**
 * Creates the document without `id` (the server sets its author), updates it otherwise. For a "creation date"
 * template, `documentDate` is today in the browser's time zone (`today()`), not the server's UTC day.
 */
export const useSaveDocument = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveDocument,
    meta: { inlineError: true },
    onSuccess: async (document) => {
      queryClient.setQueryData(documentQueryKeys.item(document.id), document)
      await invalidateDocumentLists(queryClient, document.clientId)
    },
  })
}

/** The old server archives them: they leave every list. */
export const useDeleteDocuments = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (documents: Pick<ClientDocument, 'id' | 'clientId'>[]) =>
      http.delete(
        '/client-documents',
        documents.map((document) => document.id),
      ),
    meta: { success: 'documents.deleted' },
    onSuccess: async (_data, documents) => {
      for (const { id } of documents) queryClient.removeQueries({ queryKey: documentQueryKeys.item(id) })
      await Promise.all(
        [...new Set(documents.map((document) => document.clientId))].map((clientId) =>
          invalidateDocumentLists(queryClient, clientId),
        ),
      )
    },
  })
}
