import { dateOnlyToIso, type DateOnly } from '@src/types/date-only'
import type { UploadedFile } from '@src/types/uploaded-file'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { downloadBlob } from './download-blob'
import { toItems, type PageDto } from './dto'
import { http } from './http'
import { clientQueryKeys, uploadedFileQueryKeys } from './query-keys'
import { toUploadedFile, toUploadedFileDto, type UploadedFileDto } from './uploaded-file-transform'

export interface UploadFileVariables {
  clientId: string
  file: File
  /** Defaults to the file's own name. */
  name?: string
  documentDate: DateOnly
  /** Fraction sent, from 0 to 1 (real server only, see `http.upload`). */
  onProgress?: (fraction: number) => void
  signal?: AbortSignal
}

// The old server takes the metadata first, then the content. If the content fails, the metadata is deleted so no
// file without content is left behind.
const uploadFile = async ({ clientId, file, name, documentDate, onProgress, signal }: UploadFileVariables) => {
  const metadata = toUploadedFile(
    await http.post<UploadedFileDto>('/uploaded-files', {
      clientId,
      name: name ?? file.name,
      documentDate: dateOnlyToIso(documentDate),
    }),
  )
  try {
    await http.upload(`/uploaded-files/${metadata.id}/content`, file, { onProgress, signal })
  } catch (error) {
    await http.delete('/uploaded-files', [metadata.id]).catch(() => undefined)
    throw error
  }
  return metadata
}

const invalidateClientFiles = (queryClient: QueryClient, clientIds: string[]) =>
  Promise.all([
    ...[...new Set(clientIds)].map((clientId) =>
      queryClient.invalidateQueries({ queryKey: uploadedFileQueryKeys.byClient(clientId) }),
    ),
    queryClient.invalidateQueries({ queryKey: clientQueryKeys.purgeCandidates() }),
  ])

export const useGetClientFiles = (clientId: string) =>
  useQuery({
    queryKey: uploadedFileQueryKeys.byClient(clientId),
    queryFn: async ({ signal }) =>
      toItems(
        await http.get<PageDto<UploadedFileDto>>('/uploaded-files', { query: { clientId }, signal }),
        toUploadedFile,
      ),
  })

/** One file per call; the caller runs several in parallel for a multiple selection. */
export const useUploadFile = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: uploadFile,
    meta: { inlineError: true },
    onSuccess: (file) => invalidateClientFiles(queryClient, [file.clientId]),
  })
}

/** Renames or re-dates a file. */
export const useUpdateFile = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (file: UploadedFile) =>
      toUploadedFile(await http.put<UploadedFileDto>(`/uploaded-files/${file.id}`, toUploadedFileDto(file))),
    meta: { inlineError: true },
    onSuccess: (file) => invalidateClientFiles(queryClient, [file.clientId]),
  })
}

export const useDeleteFiles = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (files: Pick<UploadedFile, 'id' | 'clientId'>[]) =>
      http.delete(
        '/uploaded-files',
        files.map((file) => file.id),
      ),
    meta: { success: 'files.deleted' },
    onSuccess: (_data, files) =>
      invalidateClientFiles(
        queryClient,
        files.map((file) => file.clientId),
      ),
  })
}

/** The file's content, to show in a tab: through `http`, so errors and 401s are handled (a plain link would not). */
export const useLoadFileContent = () =>
  useMutation({
    mutationFn: async (file: Pick<UploadedFile, 'uri'>) =>
      (await http.getBlob(file.uri, { fromServerRoot: true })).blob,
  })

/** Saves the file's content under its name. */
export const useDownloadFile = () =>
  useMutation({
    mutationFn: async (file: Pick<UploadedFile, 'uri' | 'name'>) =>
      downloadBlob(await http.getBlob(file.uri, { fromServerRoot: true }), file.name),
  })
