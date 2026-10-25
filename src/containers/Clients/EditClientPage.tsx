import { Skeleton } from '@mui/material'
import { useGetClient } from '@src/api/client-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import { useBackPath } from '@src/hooks/useBackPath'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { useTranslation } from 'react-i18next'
import { clientPaths } from './client-paths'
import ClientForm from './components/ClientForm'

/** A 403 (blocked file) or 404 replaces the page (`useGetClient`). */
const EditClientPage = () => {
  const { t } = useTranslation()
  const clientId = useRouteParam('clientId')
  // The file's own `from`, handed back to it on Cancel and after the save.
  const { fromState } = useBackPath(clientPaths.list())
  const { data: client, isPending, error, refetch } = useGetClient(clientId)

  return (
    <PageContainer
      title={client ? t('clients.edit.title', { name: `${client.values.firstName} ${client.values.lastName}` }) : ''}
    >
      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={480} />}
      {client && <ClientForm client={client} cancelPath={clientPaths.detail(clientId)} fromState={fromState} />}
    </PageContainer>
  )
}

export default EditClientPage
