import { Button, Skeleton } from '@mui/material'
import { useGetClient } from '@src/api/client-api'
import { useGetDocument } from '@src/api/document-api'
import { useGetFormTemplate } from '@src/api/form-template-api'
import { useMarkAsReadWhileShown } from '@src/api/notification-api'
import { usePermissions } from '@src/components/Auth/usePermissions'
import { useCanEditDocument } from '@src/components/Document/useCanEditDocument'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import { clientPaths } from '@src/containers/Clients/client-paths'
import { dashboardPaths } from '@src/containers/Dashboard/dashboard-paths'
import { useBackPath } from '@src/hooks/useBackPath'
import { useRouteParam } from '@src/hooks/useRouteParam'
import type { ClientDocument } from '@src/types/client-document'
import { EVOLUTIVE_NOTE_FORM_ID } from '@src/types/form-template'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import DocumentForm from './components/DocumentForm'
import DocumentReadOnly from './components/DocumentReadOnly'
import DocumentSubtitle from './components/DocumentSubtitle'

/** Without a caller: the client file's tab that lists the document, or the dashboard (no client, or no access). */
const getFallbackPath = (document: ClientDocument | undefined, hasClientAccess: boolean) => {
  if (!document?.clientId || !hasClientAccess) return dashboardPaths.home()
  return document.formId === EVOLUTIVE_NOTE_FORM_ID
    ? clientPaths.notes(document.clientId)
    : clientPaths.documents(document.clientId)
}

/**
 * A document by its id, outside the client files' guard: an account without them reopens its own documents. Read-only
 * when the user may not change it. A 403 or 404 replaces the page (`useGetDocument`).
 */
const DocumentPage = () => {
  const { t } = useTranslation()
  const documentId = useRouteParam('documentId')
  const navigate = useNavigate()
  const { hasPermission } = usePermissions()
  const canEditDocument = useCanEditDocument()
  const hasClientAccess = hasPermission('clientFiles.access')
  const { data: document, isPending, error, refetch } = useGetDocument(documentId)
  const { data: template, error: templateError, refetch: refetchTemplate } = useGetFormTemplate(document?.formId)
  // The client's name; the server refuses it to an account without client files.
  const { data: client } = useGetClient(hasClientAccess ? (document?.clientId ?? undefined) : undefined)
  const { backPath, backState } = useBackPath(getFallbackPath(document, hasClientAccess))
  const pageError = error ?? templateError
  const isReadOnly = !!document && !canEditDocument(document)
  // Only a follower (who reads client files' content) has notifications.
  useMarkAsReadWhileShown(hasPermission('clientFiles.readContent') ? document?.id : undefined)

  return (
    <PageContainer
      title={template?.name ?? <Skeleton width={240} />}
      subtitle={document && <DocumentSubtitle client={client} day={document.documentDate} />}
      actions={
        // The form has its own Cancel.
        isReadOnly && (
          <Button variant="outlined" startIcon={<ArrowLeft size={18} />} href={backPath} state={backState}>
            {t('common.back')}
          </Button>
        )
      }
    >
      {pageError && (
        <ErrorAlert error={pageError} withTitle onRetry={() => void (error ? refetch() : refetchTemplate())} />
      )}
      {(isPending || (document && !template && !templateError)) && <Skeleton variant="rounded" height={480} />}
      {document &&
        template &&
        (isReadOnly ? (
          <DocumentReadOnly template={template} document={document} />
        ) : (
          <DocumentForm
            template={template}
            document={document}
            clientId={document.clientId}
            onSaved={() => navigate(backPath, { replace: true, state: backState })}
            onCancel={() => void navigate(backPath, { state: backState })}
          />
        ))}
    </PageContainer>
  )
}

export default DocumentPage
