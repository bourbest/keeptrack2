import { Button, Card, CardContent, Chip, Grid, Skeleton, Stack, Typography } from '@mui/material'
import { useGetClient } from '@src/api/client-api'
import { useGetFormTemplate } from '@src/api/form-template-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import { fromQuillHtml } from '@src/components/Form/quill-html'
import { richTextContentSx } from '@src/components/Form/rich-text-styles'
import PageContainer from '@src/components/Layout/PageContainer'
import HtmlContent from '@src/form-engine/HtmlContent'
import { isRichTextEmpty } from '@src/form-engine/rich-text-html'
import TemplateView from '@src/form-engine/TemplateView'
import { usePermissions } from '@src/components/Auth/usePermissions'
import { useBackPath } from '@src/hooks/useBackPath'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { CLIENT_FORM_ID } from '@src/types/form-template'
import { ArrowLeft, Pencil } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'
import { clientPaths } from './client-paths'
import { getAddedFieldsTemplate } from './client-view'
import ClientContactCard from './components/ClientContactCard'
import ClientLinksCard from './components/ClientLinksCard'
import ClientTabs from './components/ClientTabs'
import FollowButton from './components/FollowButton'
import { useClientChoiceLabel } from '@src/components/Client/useClientChoiceLabel'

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
  const addedFieldsTemplate = useMemo(() => template && getAddedFieldsTemplate(template), [template])
  const choiceLabel = useClientChoiceLabel()
  const { hasPermission } = usePermissions()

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

  const { firstName, lastName, clientTypeId, pronoun, notes } = client.values
  const type = choiceLabel('clientTypeId', clientTypeId)
  const pronounLabel = choiceLabel('pronoun', pronoun)

  return (
    <PageContainer
      title={`${firstName} ${lastName}`}
      actions={
        <>
          {backButton}
          {hasPermission('clientFiles.readContent') && <FollowButton clientId={clientId} />}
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
      <Stack direction="row" spacing={1} sx={{ mt: -1.5, mb: 3, flexWrap: 'wrap' }}>
        {type && <Chip label={type} color="primary" variant="outlined" />}
        {pronounLabel && <Chip label={pronounLabel} variant="outlined" />}
        {client.isArchived && <Chip label={t('clients.view.archived')} color="warning" />}
      </Stack>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <ClientContactCard client={client} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ClientLinksCard clientId={clientId} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h3" sx={{ mb: 1 }}>
                {t('clients.view.notes')}
              </Typography>
              {isRichTextEmpty(notes) ? (
                <Typography color="text.secondary">{t('common.notAvailable')}</Typography>
              ) : (
                <HtmlContent html={fromQuillHtml(notes)} sx={richTextContentSx} />
              )}
            </CardContent>
          </Card>
        </Grid>
        {addedFieldsTemplate && addedFieldsTemplate.grids.length > 0 && (
          <Grid size={12}>
            <Card>
              <CardContent>
                <Typography variant="h3" sx={{ mb: 2 }}>
                  {t('clients.view.otherInformation')}
                </Typography>
                <TemplateView template={addedFieldsTemplate} values={client.values} />
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
      {hasPermission('clientFiles.readContent') && <ClientTabs clientId={clientId} />}
      <Outlet />
    </PageContainer>
  )
}

export default ClientPage
