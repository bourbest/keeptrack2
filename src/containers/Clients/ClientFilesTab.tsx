import {
  Box,
  Button,
  Checkbox,
  Link,
  Skeleton,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { useGetNotificationCounts } from '@src/api/notification-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import TooltipIconButton from '@src/components/Layout/TooltipIconButton'
import EmptyState from '@src/components/Table/EmptyState'
import SelectionToolbar from '@src/components/Table/SelectionToolbar'
import TableCard from '@src/components/Table/TableCard'
import { FROM_SM } from '@src/components/Table/table-cell-display'
import { useSelection } from '@src/components/Table/useSelection'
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
        <Button variant="contained" startIcon={<Upload />} onClick={() => inputRef.current?.click()}>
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
        <EmptyState>{t('clients.files.empty')}</EmptyState>
      ) : (
        <TableCard
          toolbar={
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
          }
        >
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox {...selection.allCheckboxProps(t('clients.files.selectAll'))} />
              </TableCell>
              <TableCell>{t('clients.files.date')}</TableCell>
              <TableCell>{t('clients.files.name')}</TableCell>
              <TableCell sx={FROM_SM}>{t('clients.files.addedBy')}</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {files.map((file) => (
              <TableRow key={file.id} hover selected={selection.selectedIds.has(file.id)}>
                <TableCell padding="checkbox">
                  <Checkbox {...selection.rowCheckboxProps(file.id, t('clients.files.select', { name: file.name }))} />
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
                <TableCell sx={FROM_SM}>{file.authorName}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  <TooltipIconButton title={t('common.edit')} size="small" onClick={() => void editFiles([file])}>
                    <Pencil size={16} />
                  </TooltipIconButton>
                  <TooltipIconButton title={t('clients.files.download')} size="small" onClick={() => onDownload(file)}>
                    <Download size={16} />
                  </TooltipIconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableCard>
      )}
    </Stack>
  )
}

export default ClientFilesTab
