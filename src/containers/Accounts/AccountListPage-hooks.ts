import { useArchiveAccounts, useGetAccounts, useRestoreAccounts } from '@src/api/account-api'
import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { useDebouncedInput } from '@src/hooks/useDebouncedInput'
import { useUrlFilters } from '@src/hooks/useUrlFilters'
import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { accountFiltersSchema } from './account-filters-schema'

export const PAGE_SIZE = 25
const SEARCH_DELAY_MS = 300

/** The page of accounts the URL asks for. The search field writes to the URL once the typing pauses. */
export const useAccountList = () => {
  const { filters, setFilters } = useUrlFilters(accountFiltersSchema)
  const query = useGetAccounts(
    { search: filters.search, isArchived: filters.archived },
    { page: filters.page, pageSize: PAGE_SIZE },
  )
  const pageCount = query.data && Math.max(1, Math.ceil(query.data.totalCount / PAGE_SIZE))

  // Changes of view and search start over at page 1.
  const commitSearch = useCallback((search: string) => setFilters({ search, page: 1 }), [setFilters])
  const [searchInput, setSearchInput] = useDebouncedInput(filters.search, commitSearch, SEARCH_DELAY_MS)
  const setArchived = useCallback((archived: boolean) => setFilters({ archived, page: 1 }), [setFilters])
  const setPage = useCallback((page: number) => setFilters({ page }), [setFilters])

  // A page emptied by an archive, or a page number beyond the end in the URL: go to the last page.
  useEffect(() => {
    if (pageCount !== undefined && filters.page > pageCount) setFilters({ page: pageCount })
  }, [pageCount, filters.page, setFilters])

  return {
    filters,
    searchInput,
    setSearchInput,
    setArchived,
    setPage,
    pageCount,
    /** The query result as is (spreading it would subscribe to every field). */
    accounts: query,
  }
}

/** Archive (confirmed: they can no longer sign in) and restore the selected accounts, then clear the selection. */
export const useAccountListActions = (selectedIds: ReadonlySet<string>, clearSelection: () => void) => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const { mutate: archive, isPending: isArchiving } = useArchiveAccounts()
  const { mutate: restore, isPending: isRestoring } = useRestoreAccounts()
  const count = selectedIds.size

  const onArchive = useCallback(async () => {
    const confirmed = await confirm({
      title: t('accounts.list.archiveTitle', { count }),
      message: t('accounts.list.archiveMessage', { count }),
      confirmLabel: t('accounts.list.archive'),
    })
    if (confirmed) archive([...selectedIds], { onSuccess: clearSelection })
  }, [confirm, t, count, archive, selectedIds, clearSelection])

  const onRestore = useCallback(
    () => restore([...selectedIds], { onSuccess: clearSelection }),
    [restore, selectedIds, clearSelection],
  )

  return { onArchive, onRestore, isBusy: isArchiving || isRestoring }
}
