import {
  Box,
  Button,
  Checkbox,
  Chip,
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
  Tooltip,
  Typography,
} from '@mui/material'
import { useGetNotificationCounts } from '@src/api/notification-api'
import { useCanEditDocument } from '@src/components/Document/useCanEditDocument'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import { documentPaths } from '@src/containers/Documents/document-paths'
import { useFromHere } from '@src/hooks/useBackPath'
import { useFormatDay } from '@src/hooks/useFormatDay'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useClientDocuments, useCreateDocument, useDeleteSelectedDocuments } from './ClientDocumentsTab-hooks'
import NotificationChip from './components/NotificationChip'
import SelectionToolbar from '@src/components/Table/SelectionToolbar'
import { useSelection } from '@src/components/Table/useSelection'

/** The file's documents other than notes; checked documents the user may change can be deleted together. */
const ClientDocumentsTab = () => {
  const { t } = useTranslation()
  const clientId = useRouteParam('clientId')
  const fromHere = useFromHere()
  const formatDay = useFormatDay()
  const canEditDocument = useCanEditDocument()
  const { documents, query, templateName, creatableTemplates } = useClientDocuments(clientId)
  const deletable = documents?.filter(canEditDocument) ?? []
  const selection = useSelection(deletable.map((document) => document.id))
  const createDocument = useCreateDocument(clientId, creatableTemplates)
  const { data: counts } = useGetNotificationCounts()
  const { onDelete, isDeleting } = useDeleteSelectedDocuments(
    deletable.filter((document) => selection.selectedIds.has(document.id)),
    selection.clear,
  )

  if (query.error) return <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
  if (!documents) return <Skeleton variant="rounded" height={240} />

  return (
    <Stack spacing={2}>
      {creatableTemplates.length > 0 && (
        <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
          <Button variant="contained" startIcon={<Plus size={18} />} onClick={() => void createDocument()}>
            {t('clients.documents.create')}
          </Button>
        </Stack>
      )}
      {documents.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
          {t('clients.documents.empty')}
        </Typography>
      ) : (
        <Paper variant="outlined">
          {selection.selectedIds.size > 0 && (
            <SelectionToolbar count={selection.selectedIds.size}>
              <Button
                size="small"
                color="error"
                startIcon={<Trash2 size={16} />}
                disabled={isDeleting}
                onClick={() => void onDelete()}
              >
                {t('common.delete')}
              </Button>
            </SelectionToolbar>
          )}
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={selection.isAllSelected}
                      indeterminate={selection.selectedIds.size > 0 && !selection.isAllSelected}
                      disabled={deletable.length === 0}
                      onChange={selection.toggleAll}
                      slotProps={{ input: { 'aria-label': t('clients.documents.selectAll') } }}
                    />
                  </TableCell>
                  <TableCell>{t('clients.documents.date')}</TableCell>
                  <TableCell>{t('clients.documents.template')}</TableCell>
                  <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                    {t('clients.documents.author')}
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {documents.map((document) => {
                  const name = templateName(document.formId)
                  const canDelete = canEditDocument(document)
                  const selected = selection.selectedIds.has(document.id)
                  return (
                    <TableRow key={document.id} hover selected={selected}>
                      <TableCell padding="checkbox">
                        <Tooltip title={canDelete ? '' : t('clients.documents.cannotDelete')}>
                          {/* A disabled checkbox gets no pointer events: the span carries the tooltip. */}
                          <Box component="span">
                            <Checkbox
                              checked={selected}
                              disabled={!canDelete}
                              onChange={() => selection.toggle(document.id)}
                              slotProps={{ input: { 'aria-label': t('clients.documents.select', { name }) } }}
                            />
                          </Box>
                        </Tooltip>
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        <Link href={documentPaths.detail(document.id)} state={fromHere}>
                          {formatDay(document.documentDate)}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Link href={documentPaths.detail(document.id)} state={fromHere}>
                          {name}
                        </Link>
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{document.authorName}</TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
                          <NotificationChip targetId={document.id} notifications={counts?.byTarget.get(document.id)} />
                          {document.status === 'draft' && (
                            <Chip size="small" color="warning" label={t('enum.documentStatus.draft')} />
                          )}
                        </Stack>
                      </TableCell>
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

export default ClientDocumentsTab
