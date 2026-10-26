import {
  Box,
  Button,
  Checkbox,
  IconButton,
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
import ErrorAlert from '@src/components/Error/ErrorAlert'
import { useFormatDay } from '@src/hooks/useFormatDay'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { Download, Pencil, Trash2, Upload } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  useAddFiles,
  useClientFiles,
  useDeleteSelectedFiles,
  useEditFiles,
  useFileDrop,
  useOpenFileAsRead,
} from './ClientFilesTab-hooks'
import NotificationChip from './components/NotificationChip'
import SelectionToolbar from '@src/components/Table/SelectionToolbar'
import { useSelection } from '@src/components/Table/useSelection'

/** The files attached to the client file: added by picking or dropping them, opened, renamed, deleted. */
const ClientFilesTab = () => {
  const { t } = useTranslation()
  const clientId = useRouteParam('clientId')
  const formatDay = useFormatDay()
  const inputRef = useRef<HTMLInputElement>(null)
  const { files, query } = useClientFiles(clientId)
  const selection = useSelection(files?.map((file) => file.id) ?? [])
  const selected = files?.filter((file) => selection.selectedIds.has(file.id)) ?? []
  const addFiles = useAddFiles(clientId)
  const editFiles = useEditFiles()
  const { data: counts } = useGetNotificationCounts()
  const { onOpen, onDownload } = useOpenFileAsRead()
  const { onDelete, isDeleting } = useDeleteSelectedFiles(selected, selection.clear)
  const { isDragging, dropProps } = useFileDrop(addFiles)

  if (query.error) return <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
  if (!files) return <Skeleton variant="rounded" height={240} />

  return (
    <Stack spacing={2}>
      <Box
        {...dropProps}
        sx={{
          border: 2,
          borderStyle: 'dashed',
          borderColor: isDragging ? 'primary.main' : 'divider',
          bgcolor: isDragging ? 'action.hover' : undefined,
          borderRadius: 2,
          p: 2,
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 2,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Typography color="text.secondary">{t('clients.files.dropHint')}</Typography>
        <Button variant="contained" startIcon={<Upload size={18} />} onClick={() => inputRef.current?.click()}>
          {t('clients.files.add')}
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          onChange={(event) => {
            addFiles([...(event.target.files ?? [])])
            // The same file can be picked again.
            event.target.value = ''
          }}
        />
      </Box>

      {files.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
          {t('clients.files.empty')}
        </Typography>
      ) : (
        <Paper variant="outlined">
          {selection.selectedIds.size > 0 && (
            <SelectionToolbar count={selection.selectedIds.size}>
              <Button
                size="small"
                startIcon={<Pencil size={16} />}
                disabled={isDeleting}
                onClick={() => void editFiles(selected).then((count) => count && selection.clear())}
              >
                {t('common.edit')}
              </Button>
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
                      onChange={selection.toggleAll}
                      slotProps={{ input: { 'aria-label': t('clients.files.selectAll') } }}
                    />
                  </TableCell>
                  <TableCell>{t('clients.files.date')}</TableCell>
                  <TableCell>{t('clients.files.name')}</TableCell>
                  <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{t('clients.files.addedBy')}</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {files.map((file) => {
                  const isSelected = selection.selectedIds.has(file.id)
                  return (
                    <TableRow key={file.id} hover selected={isSelected}>
                      <TableCell padding="checkbox">
                        <Checkbox
                          checked={isSelected}
                          onChange={() => selection.toggle(file.id)}
                          slotProps={{ input: { 'aria-label': t('clients.files.select', { name: file.name }) } }}
                        />
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        <Link component="button" type="button" onClick={() => onOpen(file)}>
                          {formatDay(file.documentDate)}
                        </Link>
                      </TableCell>
                      <TableCell sx={{ overflowWrap: 'anywhere' }}>
                        {/* Under the name: the actions column has no room for it on a phone. */}
                        <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
                          <Link component="button" type="button" onClick={() => onOpen(file)}>
                            {file.name}
                          </Link>
                          <NotificationChip targetId={file.id} notifications={counts?.byTarget.get(file.id)} />
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{file.authorName}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title={t('common.edit')}>
                          <IconButton size="small" onClick={() => void editFiles([file])} aria-label={t('common.edit')}>
                            <Pencil size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title={t('clients.files.download')}>
                          <IconButton
                            size="small"
                            onClick={() => onDownload(file)}
                            aria-label={t('clients.files.download')}
                          >
                            <Download size={16} />
                          </IconButton>
                        </Tooltip>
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

export default ClientFilesTab
