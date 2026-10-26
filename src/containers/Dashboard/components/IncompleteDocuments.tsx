import {
  Link,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import { documentPaths } from '@src/containers/Documents/document-paths'
import { useFromHere } from '@src/hooks/useBackPath'
import { useFormatDay } from '@src/hooks/useFormatDay'
import { toDateOnly } from '@src/types/date-only'
import { useTranslation } from 'react-i18next'
import { useIncompleteDocuments } from './IncompleteDocuments-hooks'

const hiddenOnXs = { display: { xs: 'none', sm: 'table-cell' } }

/** The user's drafts, each cell leading to the document. */
const IncompleteDocuments = () => {
  const { t } = useTranslation()
  const fromHere = useFromHere()
  const formatDay = useFormatDay()
  const { documents, query, templateName } = useIncompleteDocuments()

  return (
    <Stack spacing={2} component="section">
      <Typography variant="h2">{t('dashboard.incompleteDocuments')}</Typography>
      {query.error && <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />}
      {query.isPending && <Skeleton variant="rounded" height={160} />}
      {documents?.length === 0 && <Typography color="text.secondary">{t('dashboard.noIncompleteDocument')}</Typography>}
      {!!documents?.length && (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('dashboard.template')}</TableCell>
                  <TableCell>{t('dashboard.client')}</TableCell>
                  <TableCell sx={hiddenOnXs}>{t('dashboard.createdOn')}</TableCell>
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
                        {document.client &&
                          cell(`${document.client.values.firstName} ${document.client.values.lastName}`)}
                      </TableCell>
                      <TableCell sx={{ ...hiddenOnXs, whiteSpace: 'nowrap' }}>
                        {cell(formatDay(toDateOnly(document.createdOn)))}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{cell(formatDay(document.documentDate))}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Stack>
  )
}

export default IncompleteDocuments
