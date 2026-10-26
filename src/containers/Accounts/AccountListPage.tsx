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
  Tooltip,
  Typography,
} from '@mui/material'
import { useOrganismRoleLabel } from '@src/components/Account/useOrganismRoleLabel'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import SelectionToolbar from '@src/components/Table/SelectionToolbar'
import { useSelection } from '@src/components/Table/useSelection'
import { useAuth } from '@src/contexts/auth-context'
import { useFromHere } from '@src/hooks/useBackPath'
import { Archive, ArchiveRestore, FolderLock, Search, UserPlus, X } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { accountPaths } from './account-paths'
import { getSelectableAccountIds } from './account-rules'
import { PAGE_SIZE, useAccountList, useAccountListActions } from './AccountListPage-hooks'

// On a phone, one "Name" column (first and last name, wrapping) replaces the two, and the organism role is hidden.
const PHONE_ONLY = { display: { xs: 'table-cell', sm: 'none' } }
const FROM_SM = { display: { xs: 'none', sm: 'table-cell' } }

/** Accounts by full name, active or archived; the signed-in user's own row cannot be checked. */
const AccountListPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const fromHere = useFromHere()
  const organismRoleLabel = useOrganismRoleLabel()
  const searchRef = useRef<HTMLInputElement>(null)
  const list = useAccountList()
  const { filters, pageCount } = list
  const { data: page, isPending, error, refetch } = list.accounts
  const items = page?.items ?? []
  const selectableIds = getSelectableAccountIds(items, user?.id)
  const selection = useSelection(selectableIds)
  const actions = useAccountListActions(selection.selectedIds, selection.clear)

  return (
    <PageContainer
      title={t('menus.accounts')}
      actions={
        <Button variant="contained" startIcon={<UserPlus size={18} />} href={accountPaths.create()} state={fromHere}>
          {t('accounts.list.create')}
        </Button>
      }
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { sm: 'center' } }}>
        <TextField
          inputRef={searchRef}
          value={list.searchInput}
          onChange={(event) => list.setSearchInput(event.target.value)}
          placeholder={t('accounts.list.search')}
          slotProps={{
            htmlInput: { 'aria-label': t('accounts.list.search') },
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
                    aria-label={t('accounts.list.clearSearch')}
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
          aria-label={t('accounts.list.view')}
        >
          <ToggleButton value={false}>{t('accounts.list.active')}</ToggleButton>
          <ToggleButton value={true}>{t('accounts.list.archivedView')}</ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={320} />}
      {page?.totalCount === 0 && (
        <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
          {filters.search.trim()
            ? t('accounts.list.noResult', { search: filters.search.trim() })
            : filters.archived
              ? t('accounts.list.noArchived')
              : t('accounts.list.noAccount')}
        </Typography>
      )}
      {page && page.totalCount > 0 && (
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
                  {t('accounts.list.restore')}
                </Button>
              ) : (
                <Button
                  size="small"
                  startIcon={<Archive size={16} />}
                  disabled={actions.isBusy}
                  onClick={() => void actions.onArchive()}
                >
                  {t('accounts.list.archive')}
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
                    disabled={selectableIds.length === 0}
                    onChange={selection.toggleAll}
                    slotProps={{ input: { 'aria-label': t('accounts.list.selectAll') } }}
                  />
                </TableCell>
                <TableCell>{t('accounts.username')}</TableCell>
                <TableCell sx={PHONE_ONLY}>{t('accounts.list.name')}</TableCell>
                <TableCell sx={FROM_SM}>{t('accounts.lastName')}</TableCell>
                <TableCell sx={FROM_SM}>{t('accounts.firstName')}</TableCell>
                <TableCell sx={FROM_SM}>{t('accounts.organismRole')}</TableCell>
                <TableCell padding="checkbox" aria-label={t('accounts.list.actions')} />
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((account) => {
                const name = `${account.firstName} ${account.lastName}`
                const isSelf = account.id === user?.id
                const selected = selection.selectedIds.has(account.id)
                const checkbox = (
                  <Checkbox
                    checked={selected}
                    disabled={isSelf}
                    onChange={() => selection.toggle(account.id)}
                    slotProps={{ input: { 'aria-label': t('accounts.list.select', { name }) } }}
                  />
                )
                return (
                  <TableRow key={account.id} hover selected={selected}>
                    <TableCell padding="checkbox">
                      {isSelf ? (
                        <Tooltip title={t('accounts.list.selfNotSelectable')}>
                          <span>{checkbox}</span>
                        </Tooltip>
                      ) : (
                        checkbox
                      )}
                    </TableCell>
                    <TableCell sx={{ overflowWrap: 'anywhere' }}>
                      <Link href={accountPaths.edit(account.id)} state={fromHere}>
                        {account.username}
                      </Link>
                    </TableCell>
                    <TableCell sx={[PHONE_ONLY, { overflowWrap: 'anywhere' }]}>{name}</TableCell>
                    <TableCell sx={FROM_SM}>{account.lastName}</TableCell>
                    <TableCell sx={FROM_SM}>{account.firstName}</TableCell>
                    <TableCell sx={FROM_SM}>{organismRoleLabel(account.organismRole)}</TableCell>
                    <TableCell padding="checkbox">
                      <Tooltip title={t('blockedFiles.title')}>
                        <IconButton
                          size="small"
                          href={accountPaths.blockedFiles(account.id)}
                          state={fromHere}
                          aria-label={t('accounts.list.blockedFilesOf', { name })}
                        >
                          <FolderLock size={18} />
                        </IconButton>
                      </Tooltip>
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
                count={page.totalCount}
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

export default AccountListPage
