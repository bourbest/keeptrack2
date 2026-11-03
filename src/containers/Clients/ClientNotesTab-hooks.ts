import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { useDeleteDocuments, useGetClientDocuments } from '@src/api/document-api'
import { useClearOrphanNotifications } from '@src/api/notification-api'
import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { useFormatDay } from '@src/hooks/useFormatDay'
import type { ClientDocument } from '@src/types/client-document'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { byDocumentDateDesc } from './client-content'

/**
 * The file's evolution notes, the most recent first (the query result as is, `notes` derived from it). The documents'
 * orphan notifications are cleared.
 */
export const useClientNotes = (clientId: string) => {
  const query = useGetClientDocuments(clientId)
  useClearOrphanNotifications(clientId, ['note', 'document'], query)
  const notes = query.data
    ?.filter((document) => document.formId === EVOLUTIVE_NOTE_FORM_ID)
    .toSorted(byDocumentDateDesc)
  return { notes, documents: query }
}

/** Deletes a note once confirmed. */
export const useDeleteNote = () => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const formatDay = useFormatDay()
  const { mutate: deleteDocuments } = useDeleteDocuments()

  return useCallback(
    async (note: ClientDocument) => {
      const confirmed = await confirm({
        title: t('clients.notes.deleteTitle', { date: formatDay(note.documentDate) }),
        message: t('clients.notes.deleteMessage'),
        confirmLabel: t('common.delete'),
        destructive: true,
      })
      if (confirmed) deleteDocuments([note])
    },
    [confirm, t, formatDay, deleteDocuments],
  )
}
