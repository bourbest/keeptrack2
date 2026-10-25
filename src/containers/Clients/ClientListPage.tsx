import {
  Box,
  Button,
  Checkbox,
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
  Typography,
} from '@mui/material'
import { usePermissions } from '@src/components/Auth/usePermissions'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import { useFromHere } from '@src/hooks/useBackPath'
import { Download, Plus, Search, X } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { clientPaths } from './client-paths'
import ClientSelectionBar from './components/ClientSelectionBar'
import { PAGE_SIZE, useClientList, useClientListActions, useClientSelection } from './ClientListPage-hooks'
import { useClientChoiceLabel } from '@src/components/Client/useClientChoiceLabel'

const ClientListPage = () => {
  const { t } = useTranslation()
  const { hasPermission } = usePermissions()
  const fromHere = useFromHere()
  const choiceLabel = useClientChoiceLabel()
  const searchRef = useRef<HTMLInputElement>(null)
  const { filters, searchInput, setSearchInput, setArchived, setPage, scope, pageCount, clients } = useClientList()
  const { data: page, isPending, error, refetch } = clients
  const items = page?.items ?? []
  const selection = useClientSelection(items, scope)
  const actions = useClientListActions(selection.selectedIds, selection.clear)
  const canExport = hasPermission('clientFiles.readContent') && !filters.archived

  return (
    <PageContainer
      title={t('menus.clients')}
      actions={
        <>
          {canExport && (
            <Button
              variant="outlined"
              startIcon={<Download size={18} />}
              loading={actions.isExporting}
              onClick={actions.onExport}
            >
              {t('clients.list.export')}
            </Button>
          )}
          <Button variant="contained" startIcon={<Plus size={18} />} href={clientPaths.create()} state={fromHere}>
            {t('clients.list.create')}
          </Button>
        </>
      }
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { sm: 'center' } }}>
        <TextField
          inputRef={searchRef}
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder={t('clients.list.search')}
          slotProps={{
            htmlInput: { 'aria-label': t('clients.list.search') },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={18} />
                </InputAdornment>
              ),
              endAdornment: searchInput && (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    edge="end"
                    aria-label={t('clients.list.clearSearch')}
                    onClick={() => {
                      setSearchInput('')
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
          onChange={(_event, archived: boolean | null) => archived !== null && setArchived(archived)}
          aria-label={t('clients.list.view')}
        >
          <ToggleButton value={false}>{t('clients.list.active')}</ToggleButton>
          <ToggleButton value={true}>{t('clients.list.archivedView')}</ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={320} />}
      {page?.totalCount === 0 && (
        <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
          {filters.search.trim()
            ? t('clients.list.noResult', { search: filters.search.trim() })
            : filters.archived
              ? t('clients.list.noArchived')
              : t('clients.list.noClient')}
        </Typography>
      )}
      {page && page.totalCount > 0 && (
        <Paper variant="outlined">
          {selection.selectedIds.size > 0 && (
            <ClientSelectionBar
              count={selection.selectedIds.size}
              archived={filters.archived}
              disabled={actions.isBusy}
              onArchive={() => void actions.onArchive()}
              onRestore={actions.onRestore}
              onDelete={() => void actions.onDelete()}
            />
          )}
          {/* No TableContainer: its overflow would make the header stick to it rather than to the window. */}
          <Table size="small" stickyHeader>
            {/* Below the fixed app bar: the default MUI toolbar's height. */}
            <TableHead sx={{ '& th': { top: { xs: 56, sm: 64 } } }}>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={selection.isAllSelected}
                    indeterminate={selection.selectedIds.size > 0 && !selection.isAllSelected}
                    onChange={selection.toggleAll}
                    slotProps={{ input: { 'aria-label': t('clients.list.selectAll') } }}
                  />
                </TableCell>
                <TableCell>{t('clients.firstName')}</TableCell>
                <TableCell>{t('clients.lastName')}</TableCell>
                <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>{t('clients.type')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((client) => {
                const { firstName, lastName, clientTypeId } = client.values
                const selected = selection.selectedIds.has(client.id)
                return (
                  <TableRow key={client.id} hover selected={selected}>
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={selected}
                        onChange={() => selection.toggle(client.id)}
                        slotProps={{
                          input: { 'aria-label': t('clients.list.select', { name: `${firstName} ${lastName}` }) },
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Link href={clientPaths.detail(client.id)} state={fromHere}>
                        {firstName}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={clientPaths.detail(client.id)} state={fromHere}>
                        {lastName}
                      </Link>
                    </TableCell>
                    <TableCell sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                      {choiceLabel('clientTypeId', clientTypeId)}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          {pageCount !== undefined && pageCount > 1 && (
            <Box
              sx={{
                position: 'sticky',
                bottom: 0,
                zIndex: 2,
                borderTop: 1,
                borderColor: 'divider',
                bgcolor: 'background.paper',
              }}
            >
              <TablePagination
                component="div"
                count={page.totalCount}
                page={filters.page - 1}
                rowsPerPage={PAGE_SIZE}
                rowsPerPageOptions={[]}
                onPageChange={(_event, index) => setPage(index + 1)}
              />
            </Box>
          )}
        </Paper>
      )}
    </PageContainer>
  )
}

export default ClientListPage
