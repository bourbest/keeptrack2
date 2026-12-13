import { Box, Button, Skeleton, Typography } from '@mui/material'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import { useBackPath } from '@src/hooks/useBackPath'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { ArrowLeft, Printer } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { clientPaths } from './client-paths'
import { useClientPrintData } from './ClientPrintPage-hooks'
import ClientSummary from './components/ClientSummary'
import NoteCard from './components/NoteCard'
import PrintDocumentCard from './components/PrintDocumentCard'

// Block boxes, not flex: browsers do not honour page breaks between flex items.
const keepTogetherSx = { breakInside: 'avoid', mb: 2 } as const
const firstDocumentSx = { ...keepTogetherSx, mt: 4, breakBefore: 'page' } as const

/**
 * The whole client file for printing: summary, evolution notes unfolded, then each document from a new page. The
 * browser prints it (Print button, or its own menu); the shell and the actions are left out on paper. A 403 (blocked
 * file) or 404 replaces the page (`useGetClient`).
 */
const ClientPrintPage = () => {
  const { t } = useTranslation()
  const clientId = useRouteParam('clientId')
  const { backPath, backState } = useBackPath(clientPaths.detail(clientId))
  const { client, clientTemplate, sections, isReady, error, retry } = useClientPrintData(clientId)

  const actions = (
    <>
      <Button variant="outlined" startIcon={<ArrowLeft />} href={backPath} state={backState}>
        {t('common.back')}
      </Button>
      <Button variant="contained" startIcon={<Printer />} disabled={!isReady} onClick={() => window.print()}>
        {t('clients.print.action')}
      </Button>
    </>
  )

  if (error)
    return (
      <PageContainer title={t('menus.clients')} actions={actions}>
        <ErrorAlert error={error} withTitle onRetry={retry} />
      </PageContainer>
    )
  if (!isReady || !client || !sections)
    return (
      <PageContainer title={<Skeleton width={240} />} actions={actions}>
        <Skeleton variant="rounded" height={320} />
      </PageContainer>
    )

  const { notes, groups } = sections

  return (
    <PageContainer title={`${client.values.firstName} ${client.values.lastName}`} actions={actions}>
      <ClientSummary client={client} template={clientTemplate} readOnly />
      <Typography variant="h2" sx={{ mt: 4, mb: 2 }}>
        {t('clients.tabs.notes')}
      </Typography>
      {notes.length === 0 && <Typography color="text.secondary">{t('clients.notes.empty')}</Typography>}
      {notes.map((note) => (
        <Box key={note.id} sx={keepTogetherSx}>
          <NoteCard note={note} print />
        </Box>
      ))}
      {groups
        .flatMap(({ template, documents }) => documents.map((document) => ({ template, document })))
        .map(({ template, document }, index) => (
          // The title in the first document's block: a document taller than a page no longer leaves it alone on one.
          <Box key={document.id} sx={index === 0 ? firstDocumentSx : keepTogetherSx}>
            {index === 0 && (
              <Typography variant="h2" sx={{ mb: 2 }}>
                {t('clients.tabs.documents')}
              </Typography>
            )}
            <PrintDocumentCard document={document} template={template} />
          </Box>
        ))}
    </PageContainer>
  )
}

export default ClientPrintPage
