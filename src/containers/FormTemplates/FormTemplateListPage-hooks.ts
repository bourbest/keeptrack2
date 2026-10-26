import { useArchiveFormTemplates, useGetFormTemplates, useRestoreFormTemplates } from '@src/api/form-template-api'
import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { useDebouncedInput } from '@src/hooks/useDebouncedInput'
import { useUrlFilters } from '@src/hooks/useUrlFilters'
import { useCallback, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { formTemplateFiltersSchema } from './form-template-filters-schema'
import { filterTemplates } from './form-template-list'

export const PAGE_SIZE = 25
const SEARCH_DELAY_MS = 300

/** Every template loaded once, then filtered, sorted and paged here as the URL asks. */
export const useFormTemplateList = () => {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'fr'
  const { filters, setFilters } = useUrlFilters(formTemplateFiltersSchema)
  const query = useGetFormTemplates({ includeArchived: true })
  const matching = useMemo(
    () => query.data && filterTemplates(query.data, filters, language),
    [query.data, filters, language],
  )
  const pageCount = matching && Math.max(1, Math.ceil(matching.length / PAGE_SIZE))
  const items = useMemo(
    () => matching?.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE) ?? [],
    [matching, filters.page],
  )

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
    totalCount: matching?.length,
    pageCount,
    items,
    /** The query result as is (spreading it would subscribe to every field). */
    templates: query,
  }
}

/** Archive (confirmed) and restore the selected templates, then clear the selection. */
export const useFormTemplateListActions = (selectedIds: ReadonlySet<string>, clearSelection: () => void) => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const { mutate: archive, isPending: isArchiving } = useArchiveFormTemplates()
  const { mutate: restore, isPending: isRestoring } = useRestoreFormTemplates()
  const count = selectedIds.size

  const onArchive = useCallback(async () => {
    const confirmed = await confirm({
      title: t('formTemplates.list.archiveTitle', { count }),
      message: t('formTemplates.list.archiveMessage', { count }),
      confirmLabel: t('formTemplates.list.archive'),
    })
    if (confirmed) archive([...selectedIds], { onSuccess: clearSelection })
  }, [confirm, t, count, archive, selectedIds, clearSelection])

  const onRestore = useCallback(
    () => restore([...selectedIds], { onSuccess: clearSelection }),
    [restore, selectedIds, clearSelection],
  )

  return { onArchive, onRestore, isBusy: isArchiving || isRestoring }
}
