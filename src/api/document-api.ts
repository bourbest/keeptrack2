import { isPageError } from '@src/errors/http-error'
import type { ClientDocument, NewClientDocument } from '@src/types/client-document'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  toClientDocument,
  toClientDocumentDto,
  toIncompleteDocument,
  type ClientDocumentDto,
  type IncompleteDocumentDto,
} from './document-transform'
import { toItems, type PageDto } from './dto'
import { http } from './http'
import { clientQueryKeys, documentQueryKeys } from './query-keys'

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
