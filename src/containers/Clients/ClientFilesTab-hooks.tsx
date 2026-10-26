import {
  useDeleteFiles,
  useDownloadFile,
  useGetClientFiles,
  useLoadFileContent,
  useUpdateFile,
  useUploadFile,
} from '@src/api/uploaded-file-api'
import { useClearOrphanNotifications, useMarkTargetAsRead } from '@src/api/notification-api'
import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { useOpenDialog } from '@src/contexts/dialog-context'
import type { UploadedFile } from '@src/types/uploaded-file'
import { useCallback, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { byDocumentDateDesc, getPreviewType, getUploadDefaults } from './client-content'
import type { FileRowValues } from './components/files-schema'
import FilesDialog from './components/FilesDialog'

// The blob URL lives long enough for the tab to load it, even a large PDF.
const PREVIEW_URL_LIFETIME_MS = 60_000

/**
 * The file's attached files, the most recent first (the query result as is, `files` derived from it). Their orphan
 * notifications are cleared.
 */
export const useClientFiles = (clientId: string) => {
  const query = useGetClientFiles(clientId)
  useClearOrphanNotifications(clientId, ['file'], query)
  return { files: query.data?.toSorted(byDocumentDateDesc), query }
}

/** Opens the dialog that names, dates and sends the chosen files. */
export const useAddFiles = (clientId: string) => {
  const openDialog = useOpenDialog()
  const { mutateAsync: uploadFile } = useUploadFile()

  return useCallback(
    (chosen: readonly File[]) => {
      if (chosen.length === 0) return
      const filesByKey = new Map(chosen.map((file, index) => [String(index), file]))
      const rows: FileRowValues[] = chosen.map((file, index) => ({ key: String(index), ...getUploadDefaults(file) }))
      const saveRow = ({ key, name, documentDate }: FileRowValues, onProgress: (fraction: number) => void) =>
        uploadFile({ clientId, file: filesByKey.get(key)!, name, documentDate, onProgress })
      void openDialog((close) => <FilesDialog mode="upload" rows={rows} saveRow={saveRow} close={close} />, {
        dismissible: false,
        maxWidth: 'md',
      })
    },
    [openDialog, uploadFile, clientId],
  )
}

/** Opens the dialog that renames and re-dates files; only the changed ones are saved. */
export const useEditFiles = () => {
  const openDialog = useOpenDialog()
  const { mutateAsync: updateFile } = useUpdateFile()

  return useCallback(
    (files: readonly UploadedFile[]) => {
      const filesById = new Map(files.map((file) => [file.id, file]))
      const rows: FileRowValues[] = files.map(({ id, name, documentDate }) => ({ key: id, name, documentDate }))
      const saveRow = async ({ key, name, documentDate }: FileRowValues) => {
        const file = filesById.get(key)!
        if (file.name !== name || file.documentDate !== documentDate) await updateFile({ ...file, name, documentDate })
      }
      return openDialog<number>((close) => <FilesDialog mode="edit" rows={rows} saveRow={saveRow} close={close} />, {
        dismissible: false,
        maxWidth: 'md',
      })
    },
    [openDialog, updateFile],
  )
}

/**
 * Shows a PDF, an image or a text in a new tab, downloads anything else. The tab opens during the click (a later
 * `window.open` is blocked as a popup), then receives the content; download if the browser blocked it anyway.
 */
const useOpenFile = () => {
  const { mutateAsync: loadContent } = useLoadFileContent()
  const { mutate: download } = useDownloadFile()

  return useCallback(
    async (file: UploadedFile) => {
      const type = getPreviewType(file.name)
      if (!type) return download(file)
      const tab = window.open('about:blank', '_blank')
      if (!tab) return download(file)
      try {
        const content = await loadContent(file)
        // Typed by the extension: the browser shows only what it was told it can.
        const url = URL.createObjectURL(new Blob([content], { type }))
        tab.location.href = url
        setTimeout(() => URL.revokeObjectURL(url), PREVIEW_URL_LIFETIME_MS)
      } catch {
        // The error toast comes from the mutation cache.
        tab.close()
      }
    },
    [loadContent, download],
  )
}

/** Opening or downloading a file marks its notifications as read. */
export const useOpenFileAsRead = () => {
  const openFile = useOpenFile()
  const { mutate: download } = useDownloadFile()
  const markAsRead = useMarkTargetAsRead()

  return {
    onOpen: useCallback(
      (file: UploadedFile) => {
        markAsRead(file.id)
        void openFile(file)
      },
      [markAsRead, openFile],
    ),
    onDownload: useCallback(
      (file: UploadedFile) => {
        markAsRead(file.id)
        download(file)
      },
      [markAsRead, download],
    ),
  }
}

/** Deletes the checked files once confirmed. */
export const useDeleteSelectedFiles = (files: UploadedFile[], clearSelection: () => void) => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const { mutate: deleteFiles, isPending } = useDeleteFiles()

  const onDelete = useCallback(async () => {
    const count = files.length
    const confirmed = await confirm({
      title: t('clients.files.deleteTitle', { count }),
      message: t('clients.files.deleteMessage', { count }),
      confirmLabel: t('common.delete'),
      destructive: true,
    })
    if (confirmed) deleteFiles(files, { onSuccess: clearSelection })
  }, [confirm, t, files, deleteFiles, clearSelection])

  return { onDelete, isDeleting: isPending }
}

/** A drop target for files from the desktop; `isDragging` while files hover over it. */
export const useFileDrop = (onFiles: (files: File[]) => void) => {
  const [isDragging, setIsDragging] = useState(false)
  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files')

  return {
    isDragging,
    dropProps: {
      onDragOver: (event: DragEvent) => {
        if (!hasFiles(event)) return
        event.preventDefault()
        setIsDragging(true)
      },
      onDragLeave: (event: DragEvent) => {
        // Leaving for a child of the target is not leaving the target.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false)
      },
      onDrop: (event: DragEvent) => {
        if (!hasFiles(event)) return
        event.preventDefault()
        setIsDragging(false)
        onFiles([...event.dataTransfer.files])
      },
    },
  }
}
