import { Skeleton } from '@mui/material'
import { useGetFormTemplate } from '@src/api/form-template-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { useTranslation } from 'react-i18next'
import DocumentForm from './components/DocumentForm'
import { useQuickEntry } from './FillFormPage-hooks'

/**
 * Quick entry of any template, outside a client file (a form shortcut of the navigation): the client is chosen in the
 * form when the template is linked to one; after a save the page stays, ready for the next entry.
 */
const FillFormPage = () => {
  const { t } = useTranslation()
  const formId = useRouteParam('formId')
  const { data: template, isPending, error, refetch } = useGetFormTemplate(formId)
  const { entry, restart, reset } = useQuickEntry()

  return (
    <PageContainer title={template?.name ?? <Skeleton width={240} />} subtitle={t('fillForm.subtitle')}>
      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={480} />}
      {template && (
        <DocumentForm
          key={`${formId}-${entry}`}
          template={template}
          clientId={null}
          choosesClient={template.clientLink === 'mandatory'}
          cancelLabel={t('fillForm.reset')}
          onCancel={(form) => void reset(form.formState.isDirty)}
          onSaved={restart}
        />
      )}
    </PageContainer>
  )
}

export default FillFormPage
