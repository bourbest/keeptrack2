import { Button, Checkbox, Link, Skeleton, TableBody, TableCell, TableHead, TableRow, Tooltip } from '@mui/material'
import { useOrganismRoleLabel } from '@src/components/Account/useOrganismRoleLabel'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import TooltipIconButton from '@src/components/Layout/TooltipIconButton'
import EmptyState from '@src/components/Table/EmptyState'
import ListFilters from '@src/components/Table/ListFilters'
import SelectionToolbar from '@src/components/Table/SelectionToolbar'
import TableCard from '@src/components/Table/TableCard'
import { FROM_SM, PHONE_ONLY } from '@src/components/Table/table-cell-display'
import { useSelection } from '@src/components/Table/useSelection'
import { useAuth } from '@src/contexts/auth-context'
import { useFromHere } from '@src/hooks/useBackPath'
import { Archive, ArchiveRestore, FolderLock, UserPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { accountPaths } from './account-paths'
import { getSelectableAccountIds } from './account-rules'
import { PAGE_SIZE, useAccountList, useAccountListActions } from './AccountListPage-hooks'

/** Accounts by full name, active or archived; the signed-in user's own row cannot be checked. */
const AccountListPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const fromHere = useFromHere()
  const organismRoleLabel = useOrganismRoleLabel()
  const list = useAccountList()
  const { filters } = list
  const { data: page, isPending, error, refetch } = list.accounts
  const items = page?.items ?? []
  const selection = useSelection(getSelectableAccountIds(items, user?.id))
  const actions = useAccountListActions(selection.selectedIds, selection.clear)

  return (
    <PageContainer
      title={t('menus.accounts')}
      actions={
        <Button variant="contained" startIcon={<UserPlus />} href={accountPaths.create()} state={fromHere}>
          {t('accounts.list.create')}
        </Button>
      }
    >
      <ListFilters
        search={list.searchInput}
        onSearchChange={list.setSearchInput}
        searchLabel={t('accounts.list.search')}
        archived={filters.archived}
        onArchivedChange={list.setArchived}
        viewLabel={t('accounts.list.view')}
      />

      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={320} />}
      {page?.totalCount === 0 && (
        <EmptyState>
          {filters.search.trim()
            ? t('accounts.list.noResult', { search: filters.search.trim() })
            : filters.archived
              ? t('accounts.list.noArchived')
              : t('accounts.list.noAccount')}
        </EmptyState>
      )}
      {page && page.totalCount > 0 && (
        <TableCard
          toolbar={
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
          }
          pagination={{ count: page.totalCount, page: filters.page, pageSize: PAGE_SIZE, onPageChange: list.setPage }}
        >
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox {...selection.allCheckboxProps(t('accounts.list.selectAll'))} />
              </TableCell>
              <TableCell>{t('accounts.username')}</TableCell>
              {/* On a phone, one "Name" column (first and last name, wrapping) replaces the two. */}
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
              const checkbox = (
                <Checkbox {...selection.rowCheckboxProps(account.id, t('accounts.list.select', { name }))} />
              )
              return (
                <TableRow key={account.id} hover selected={selection.selectedIds.has(account.id)}>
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
                    <TooltipIconButton
                      title={t('blockedFiles.title')}
                      size="small"
                      href={accountPaths.blockedFiles(account.id)}
                      state={fromHere}
                      aria-label={t('accounts.list.blockedFilesOf', { name })}
                    >
                      <FolderLock />
                    </TooltipIconButton>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </TableCard>
      )}
    </PageContainer>
  )
}

export default AccountListPage
