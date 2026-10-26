import { Button, Skeleton } from '@mui/material'
import { useGetClient } from '@src/api/client-api'
import { useGetFormTemplate } from '@src/api/form-template-api'
import { usePermissions } from '@src/components/Auth/usePermissions'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import { useBackPath, useFromHere } from '@src/hooks/useBackPath'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { CLIENT_FORM_ID } from '@src/types/form-template'
import { ArrowLeft, Pencil, Printer } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'
import { clientPaths } from './client-paths'
import ClientSummary from './components/ClientSummary'
import ClientTabs from './components/ClientTabs'
import FollowButton from './components/FollowButton'

/**
 * The client file: summary, then the content tabs (child routes) for a user who may read it. A 403 (blocked file) or
 * 404 replaces the page (`useGetClient`).
 */
const ClientPage = () => {
  const { t } = useTranslation()
  const clientId = useRouteParam('clientId')
  const { backPath, backState, fromState } = useBackPath(clientPaths.list())
  const { data: client, isPending, error, refetch } = useGetClient(clientId)
  const { data: template } = useGetFormTemplate(CLIENT_FORM_ID)
  const { hasPermission } = usePermissions()
  const fromHere = useFromHere()

  const backButton = (
    <Button variant="outlined" startIcon={<ArrowLeft size={18} />} href={backPath} state={backState}>
      {t('common.back')}
    </Button>
  )

  if (error)
    return (
      <PageContainer title={t('menus.clients')} actions={backButton}>
        <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />
      </PageContainer>
    )
  if (isPending)
    return (
      <PageContainer title={<Skeleton width={240} />} actions={backButton}>
        <Skeleton variant="rounded" height={320} />
      </PageContainer>
    )

  return (
    <PageContainer
      title={`${client.values.firstName} ${client.values.lastName}`}
      actions={
        <>
          {backButton}
          {hasPermission('clientFiles.readContent') && (
            <>
              <FollowButton clientId={clientId} />
              <Button
                variant="outlined"
                startIcon={<Printer size={18} />}
                href={clientPaths.print(clientId)}
                state={fromHere}
              >
                {t('clients.print.action')}
              </Button>
            </>
          )}
          {/* The file's own `from` goes along: after the save, its back button still returns there. */}
          <Button
            variant="contained"
            startIcon={<Pencil size={18} />}
            href={clientPaths.edit(clientId)}
            state={fromState}
          >
            {t('common.edit')}
          </Button>
        </>
      }
    >
      <ClientSummary client={client} template={template} />
      {hasPermission('clientFiles.readContent') && <ClientTabs clientId={clientId} />}
      <Outlet />
    </PageContainer>
  )
}

export default ClientPage
