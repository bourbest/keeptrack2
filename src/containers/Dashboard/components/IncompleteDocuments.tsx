import { Link, Skeleton, Stack, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import EmptyState from '@src/components/Table/EmptyState'
import TableCard from '@src/components/Table/TableCard'
import { FROM_SM } from '@src/components/Table/table-cell-display'
import { documentPaths } from '@src/containers/Documents/document-paths'
import { useFromHere } from '@src/hooks/useBackPath'
import { useFormatDay } from '@src/hooks/useFormatDay'
import { toDateOnly } from '@src/types/date-only'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useIncompleteDocuments } from './IncompleteDocuments-hooks'

/** The user's drafts, each cell leading to the document. */
const IncompleteDocuments = () => {
  const { t } = useTranslation()
  const headingId = useId()
  const fromHere = useFromHere()
  const formatDay = useFormatDay()
  const { documents, query, templateName } = useIncompleteDocuments()

  return (
    <Stack spacing={2} component="section" aria-labelledby={headingId}>
      <Typography variant="h2" id={headingId}>
        {t('dashboard.incompleteDocuments')}
      </Typography>
      {query.error && <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />}
      {query.isPending && <Skeleton variant="rounded" height={160} />}
      {documents?.length === 0 && <EmptyState>{t('dashboard.noIncompleteDocument')}</EmptyState>}
      {!!documents?.length && (
        <TableCard>
          <TableHead>
            <TableRow>
              <TableCell>{t('dashboard.template')}</TableCell>
              <TableCell>{t('dashboard.client')}</TableCell>
              <TableCell sx={FROM_SM}>{t('dashboard.createdOn')}</TableCell>
              <TableCell>{t('dashboard.documentDate')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {documents.map((document) => {
              const href = documentPaths.detail(document.id)
              const cell = (content: string) => (
                <Link href={href} state={fromHere}>
                  {content}
                </Link>
              )
              return (
                <TableRow key={document.id} hover>
                  <TableCell>{cell(templateName(document.formId))}</TableCell>
                  <TableCell>
                    {document.client && cell(`${document.client.values.firstName} ${document.client.values.lastName}`)}
                  </TableCell>
                  <TableCell sx={{ ...FROM_SM, whiteSpace: 'nowrap' }}>
                    {cell(formatDay(toDateOnly(document.createdOn)))}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{cell(formatDay(document.documentDate))}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </TableCard>
      )}
    </Stack>
  )
}

export default IncompleteDocuments
