import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { Skeleton } from '@mui/material'
import { useGetClient } from '@src/api/client-api'
import { useGetFormTemplate } from '@src/api/form-template-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import { useBackPath } from '@src/hooks/useBackPath'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { clientPaths } from '@src/containers/Clients/client-paths'
import { useNavigate } from 'react-router'
import DocumentForm from './components/DocumentForm'
import DocumentSubtitle from './components/DocumentSubtitle'

/** A new document for a client file; the save goes back to the caller, else to the file's tab that lists it. */
const CreateDocumentPage = () => {
  const clientId = useRouteParam('clientId')
  const formId = useRouteParam('formId')
  const { backPath, backState } = useBackPath(
    formId === EVOLUTIVE_NOTE_FORM_ID ? clientPaths.notes(clientId) : clientPaths.documents(clientId),
  )
  const navigate = useNavigate()
  const { data: template, isPending, error, refetch } = useGetFormTemplate(formId)
  const { data: client } = useGetClient(clientId)

  return (
    <PageContainer title={template?.name ?? <Skeleton width={240} />} subtitle={<DocumentSubtitle client={client} />}>
      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={480} />}
      {template && (
        <DocumentForm
          template={template}
          clientId={clientId}
          onSaved={() => navigate(backPath, { replace: true, state: backState })}
          onCancel={() => void navigate(backPath, { state: backState })}
        />
      )}
    </PageContainer>
  )
}

export default CreateDocumentPage
