import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { useDeleteDocuments, useGetClientDocuments } from '@src/api/document-api'
import { useGetFormTemplates } from '@src/api/form-template-api'
import { useClearOrphanNotifications } from '@src/api/notification-api'
import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { documentPaths } from '@src/containers/Documents/document-paths'
import { useOpenDialog } from '@src/contexts/dialog-context'
import { useFromHere } from '@src/hooks/useBackPath'
import type { ClientDocument } from '@src/types/client-document'
import type { FormTemplate } from '@src/types/form-template'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { byDocumentDateDesc, getCreatableTemplates } from './client-content'
import NewDocumentDialog from './components/NewDocumentDialog'

/**
 * The file's documents other than notes, the most recent first, and the templates: their names (archived ones included,
 * for older documents) and those a new document can come from. The documents' orphan notifications are cleared.
 */
export const useClientDocuments = (clientId: string) => {
  const { i18n } = useTranslation()
  const query = useGetClientDocuments(clientId)
  useClearOrphanNotifications(clientId, ['note', 'document'], query)
  const { data: templates } = useGetFormTemplates({ includeArchived: true })
  const documents = query.data
    ?.filter((document) => document.formId !== EVOLUTIVE_NOTE_FORM_ID)
    .toSorted(byDocumentDateDesc)

  return {
    documents,
    query,
    templateName: (formId: string) => templates?.find((template) => template.id === formId)?.name ?? '',
    creatableTemplates: templates ? getCreatableTemplates(templates, i18n.resolvedLanguage ?? 'fr') : [],
  }
}

/** Picks a template in a dialog, then opens the new document's page. */
export const useCreateDocument = (clientId: string, creatableTemplates: FormTemplate[]) => {
  const openDialog = useOpenDialog()
  const navigate = useNavigate()
  const fromHere = useFromHere()

  return useCallback(async () => {
    // The dialog renders outside the router: it returns the choice, the navigation happens here.
    const formId = await openDialog<string>((close) => (
      <NewDocumentDialog templates={creatableTemplates} close={close} />
    ))
    if (formId) await navigate(documentPaths.create(clientId, formId), { state: fromHere })
  }, [openDialog, navigate, fromHere, clientId, creatableTemplates])
}

/** Deletes the checked documents once confirmed. */
export const useDeleteSelectedDocuments = (documents: ClientDocument[], clearSelection: () => void) => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const { mutate: deleteDocuments, isPending } = useDeleteDocuments()

  const onDelete = useCallback(async () => {
    const count = documents.length
    const confirmed = await confirm({
      title: t('clients.documents.deleteTitle', { count }),
      message: t('clients.documents.deleteMessage', { count }),
      confirmLabel: t('common.delete'),
      destructive: true,
    })
    if (confirmed) deleteDocuments(documents, { onSuccess: clearSelection })
  }, [confirm, t, documents, deleteDocuments, clearSelection])

  return { onDelete, isDeleting: isPending }
}
