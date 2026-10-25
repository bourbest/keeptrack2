import {
  Button,
  Checkbox,
  Link,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { useGetFormShortcuts } from '@src/api/form-shortcut-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import SelectionToolbar from '@src/components/Table/SelectionToolbar'
import { useSelection } from '@src/components/Table/useSelection'
import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { formShortcutPaths } from './form-shortcut-paths'
import { useDeleteSelectedShortcuts } from './FormShortcutListPage-hooks'

/** The navigation's quick entry links, in the server's order; checked ones can be deleted together. */
const FormShortcutListPage = () => {
  const { t } = useTranslation()
  const { data: shortcuts, isPending, error, refetch } = useGetFormShortcuts()
  const selection = useSelection(shortcuts?.map((shortcut) => shortcut.id) ?? [])
  const { onDelete, isDeleting } = useDeleteSelectedShortcuts(selection.selectedIds, selection.clear)

  return (
    <PageContainer
      title={t('menus.formShortcuts')}
      actions={
        <Button variant="contained" startIcon={<Plus size={18} />} href={formShortcutPaths.create()}>
          {t('formShortcuts.create')}
        </Button>
      }
    >
      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={240} />}
      {shortcuts?.length === 0 && (
        <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
          {t('formShortcuts.empty')}
        </Typography>
      )}
      {!!shortcuts?.length && (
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
                      onChange={selection.toggleAll}
                      slotProps={{ input: { 'aria-label': t('formShortcuts.selectAll') } }}
                    />
                  </TableCell>
                  <TableCell>{t('formShortcuts.labelFr')}</TableCell>
                  <TableCell>{t('formShortcuts.labelEn')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {shortcuts.map((shortcut) => {
                  const selected = selection.selectedIds.has(shortcut.id)
                  return (
                    <TableRow key={shortcut.id} hover selected={selected}>
                      <TableCell padding="checkbox">
                        <Checkbox
                          checked={selected}
                          onChange={() => selection.toggle(shortcut.id)}
                          slotProps={{
                            input: { 'aria-label': t('formShortcuts.select', { name: shortcut.labels.fr }) },
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Link href={formShortcutPaths.edit(shortcut.id)}>{shortcut.labels.fr}</Link>
                      </TableCell>
                      <TableCell>
                        <Link href={formShortcutPaths.edit(shortcut.id)}>{shortcut.labels.en}</Link>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </PageContainer>
  )
}

export default FormShortcutListPage
