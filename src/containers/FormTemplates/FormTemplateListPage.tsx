import {
  Box,
  Button,
  Checkbox,
  Chip,
  IconButton,
  InputAdornment,
  Link,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import SelectionToolbar from '@src/components/Table/SelectionToolbar'
import { useSelection } from '@src/components/Table/useSelection'
import { useFromHere } from '@src/hooks/useBackPath'
import { Archive, ArchiveRestore, Plus, Search, X } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { formTemplatePaths } from './form-template-paths'
import { PAGE_SIZE, useFormTemplateList, useFormTemplateListActions } from './FormTemplateListPage-hooks'

/** Templates by name, active or archived; system ones cannot be archived, so they cannot be checked. */
const FormTemplateListPage = () => {
  const { t } = useTranslation()
  const fromHere = useFromHere()
  const searchRef = useRef<HTMLInputElement>(null)
  const list = useFormTemplateList()
  const { filters, items, totalCount, pageCount } = list
  const { isPending, error, refetch } = list.templates
  const selection = useSelection(items.filter((template) => !template.isSystem).map((template) => template.id))
  const actions = useFormTemplateListActions(selection.selectedIds, selection.clear)
  const selectableCount = items.filter((template) => !template.isSystem).length

  return (
    <PageContainer
      title={t('menus.formTemplates')}
      actions={
        <Button variant="contained" startIcon={<Plus size={18} />} href={formTemplatePaths.create()} state={fromHere}>
          {t('formTemplates.list.create')}
        </Button>
      }
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { sm: 'center' } }}>
        <TextField
          inputRef={searchRef}
          value={list.searchInput}
          onChange={(event) => list.setSearchInput(event.target.value)}
          placeholder={t('formTemplates.list.search')}
          slotProps={{
            htmlInput: { 'aria-label': t('formTemplates.list.search') },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={18} />
                </InputAdornment>
              ),
              endAdornment: list.searchInput && (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    edge="end"
                    aria-label={t('formTemplates.list.clearSearch')}
                    onClick={() => {
                      list.setSearchInput('')
                      searchRef.current?.focus()
                    }}
                  >
                    <X size={18} />
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
          sx={{ maxWidth: { sm: 360 } }}
        />
        <ToggleButtonGroup
          exclusive
          size="small"
          value={filters.archived}
          onChange={(_event, archived: boolean | null) => archived !== null && list.setArchived(archived)}
          aria-label={t('formTemplates.list.view')}
        >
          <ToggleButton value={false}>{t('formTemplates.list.active')}</ToggleButton>
          <ToggleButton value={true}>{t('formTemplates.list.archivedView')}</ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={320} />}
      {totalCount === 0 && (
        <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
          {filters.search.trim()
            ? t('formTemplates.list.noResult', { search: filters.search.trim() })
            : filters.archived
              ? t('formTemplates.list.noArchived')
              : t('formTemplates.list.noTemplate')}
        </Typography>
      )}
      {!!totalCount && (
        <Paper variant="outlined">
          {selection.selectedIds.size > 0 && (
            <SelectionToolbar count={selection.selectedIds.size}>
              {filters.archived ? (
                <Button
                  size="small"
                  startIcon={<ArchiveRestore size={16} />}
                  disabled={actions.isBusy}
                  onClick={actions.onRestore}
                >
                  {t('formTemplates.list.restore')}
                </Button>
              ) : (
                <Button
                  size="small"
                  startIcon={<Archive size={16} />}
                  disabled={actions.isBusy}
                  onClick={() => void actions.onArchive()}
                >
                  {t('formTemplates.list.archive')}
                </Button>
              )}
            </SelectionToolbar>
          )}
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={selection.isAllSelected}
                    indeterminate={selection.selectedIds.size > 0 && !selection.isAllSelected}
                    disabled={selectableCount === 0}
                    onChange={selection.toggleAll}
                    slotProps={{ input: { 'aria-label': t('formTemplates.list.selectAll') } }}
                  />
                </TableCell>
                <TableCell>{t('formTemplates.list.name')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((template) => {
                const selected = selection.selectedIds.has(template.id)
                const checkbox = (
                  <Checkbox
                    checked={selected}
                    disabled={template.isSystem}
                    onChange={() => selection.toggle(template.id)}
                    slotProps={{ input: { 'aria-label': t('formTemplates.list.select', { name: template.name }) } }}
                  />
                )
                return (
                  <TableRow key={template.id} hover selected={selected}>
                    <TableCell padding="checkbox">
                      {template.isSystem ? (
                        <Tooltip title={t('formTemplates.list.systemNotArchivable')}>
                          <span>{checkbox}</span>
                        </Tooltip>
                      ) : (
                        checkbox
                      )}
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Link href={formTemplatePaths.detail(template.id)} state={fromHere}>
                          {template.name}
                        </Link>
                        {template.isSystem && <Chip size="small" label={t('formTemplates.system')} />}
                      </Stack>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          {pageCount !== undefined && pageCount > 1 && (
            <Box sx={{ borderTop: 1, borderColor: 'divider' }}>
              <TablePagination
                component="div"
                count={totalCount}
                page={filters.page - 1}
                rowsPerPage={PAGE_SIZE}
                rowsPerPageOptions={[]}
                onPageChange={(_event, index) => list.setPage(index + 1)}
              />
            </Box>
          )}
        </Paper>
      )}
    </PageContainer>
  )
}

export default FormTemplateListPage
