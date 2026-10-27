import {
  useArchiveClients,
  useDeleteClients,
  useExportClients,
  useGetClients,
  useRestoreClients,
} from '@src/api/client-api'
import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { getCheckboxProps } from '@src/components/Table/useSelection'
import { useDebouncedInput } from '@src/hooks/useDebouncedInput'
import { useUrlFilters } from '@src/hooks/useUrlFilters'
import type { Client } from '@src/types/client'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { clientFiltersSchema } from './client-filters-schema'

export const PAGE_SIZE = 25
const SEARCH_DELAY_MS = 300

const NO_IDS: ReadonlySet<string> = new Set()

/** The page of clients the URL asks for. The search field writes to the URL once the typing pauses. */
export const useClientList = () => {
  const { filters, setFilters } = useUrlFilters(clientFiltersSchema)
  const query = useGetClients(
    { search: filters.search, isArchived: filters.archived },
    { page: filters.page, pageSize: PAGE_SIZE },
  )
  const pageCount = query.data && Math.max(1, Math.ceil(query.data.totalCount / PAGE_SIZE))

  // Changes of view and search start over at page 1.
  const commitSearch = useCallback((search: string) => setFilters({ search, page: 1 }), [setFilters])
  const [searchInput, setSearchInput] = useDebouncedInput(filters.search, commitSearch, SEARCH_DELAY_MS)
  const setArchived = useCallback((archived: boolean) => setFilters({ archived, page: 1 }), [setFilters])
  const setPage = useCallback((page: number) => setFilters({ page }), [setFilters])

  // A page emptied by an archive or a deletion, or a page number beyond the end in the URL: go to the last page.
  useEffect(() => {
    if (pageCount !== undefined && filters.page > pageCount) setFilters({ page: pageCount })
  }, [pageCount, filters.page, setFilters])

  return {
    filters,
    searchInput,
    setSearchInput,
    setArchived,
    setPage,
    /** Changes with the view, the search and the page: the selection does not survive it. */
    scope: `${filters.archived}|${filters.search}|${filters.page}`,
    /** The query result as is (spreading it would subscribe to every field). */
    clients: query,
  }
}

/** Checked clients of the displayed page, emptied when `scope` changes. */
export const useClientSelection = (clients: Client[], scope: string) => {
  const [selection, setSelection] = useState({ scope, ids: NO_IDS })
  // Emptied, not just hidden: coming back to the previous page must not check its clients again.
  if (selection.scope !== scope) setSelection({ scope, ids: NO_IDS })
  const selectedIds = selection.scope === scope ? selection.ids : NO_IDS

  const toggle = useCallback(
    (clientId: string) =>
      setSelection((previous) => {
        const ids = new Set(previous.scope === scope ? previous.ids : NO_IDS)
        if (!ids.delete(clientId)) ids.add(clientId)
        return { scope, ids }
      }),
    [scope],
  )

  const isAllSelected = clients.length > 0 && clients.every((client) => selectedIds.has(client.id))

  const toggleAll = useCallback(
    () => setSelection({ scope, ids: isAllSelected ? NO_IDS : new Set(clients.map((client) => client.id)) }),
    [scope, isAllSelected, clients],
  )

  const clear = useCallback(() => setSelection({ scope, ids: NO_IDS }), [scope])
  const state = { selectedIds, isAllSelected, toggle, toggleAll, clear }

  return {
    ...state,
    ...getCheckboxProps(
      state,
      clients.map((client) => client.id),
    ),
  }
}

/** Archive, restore and delete the selected clients (confirmed where it matters), and the export. */
export const useClientListActions = (selectedIds: ReadonlySet<string>, clearSelection: () => void) => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const { mutate: archive, isPending: isArchiving } = useArchiveClients()
  const { mutate: restore, isPending: isRestoring } = useRestoreClients()
  const { mutate: remove, isPending: isDeleting } = useDeleteClients()
  const { mutate: exportClients, isPending: isExporting } = useExportClients()
  const count = selectedIds.size

  const onArchive = useCallback(async () => {
    const confirmed = await confirm({
      title: t('clients.list.archiveTitle', { count }),
      message: t('clients.list.archiveMessage', { count }),
      confirmLabel: t('clients.list.archive'),
    })
    if (confirmed) archive([...selectedIds], { onSuccess: clearSelection })
  }, [confirm, t, count, archive, selectedIds, clearSelection])

  const onRestore = useCallback(
    () => restore([...selectedIds], { onSuccess: clearSelection }),
    [restore, selectedIds, clearSelection],
  )

  const onDelete = useCallback(async () => {
    const confirmed = await confirm({
      title: t('clients.list.deleteTitle', { count }),
      message: t('clients.list.deleteMessage', { count }),
      confirmLabel: t('clients.list.delete'),
      destructive: true,
    })
    if (confirmed) remove([...selectedIds], { onSuccess: clearSelection })
  }, [confirm, t, count, remove, selectedIds, clearSelection])

  return {
    onArchive,
    onRestore,
    onDelete,
    onExport: useCallback(() => exportClients(), [exportClients]),
    isBusy: isArchiving || isRestoring || isDeleting,
    isExporting,
  }
}
