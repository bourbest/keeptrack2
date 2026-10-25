import * as yup from '@ds/core/yup'
import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  FiltersExtraPersist,
  FiltersPreferences,
  FiltersUpdater,
  UseUrlFiltersOptions,
  useUrlFilters,
} from './filters'
import { PaginationParams, UseUrlPaginationOptions, useUrlPagination } from './pagination'
import { readSortFromParams, UrlSortModel, UseUrlSortOptions, writeSortToParams } from './sort'

export interface UseUrlListParamsOptions
  extends Omit<UseUrlFiltersOptions, 'extraPersist'>,
    UseUrlPaginationOptions,
    UseUrlSortOptions {
  /**
   * If true (default), any change to the filter set (`setFilters`, `reset`,
   * `preferences.restore`) resets pagination to the first page (keeping the
   * current limit). Same option as on `useUrlFiltersAndPagination`.
   */
  resetPaginationOnFilterChange?: boolean
}

export interface UseUrlListParamsResult<T extends yup.AnyObject> {
  filters: T
  setFilters: (updater: FiltersUpdater<T>) => void
  reset: () => void
  preferences: FiltersPreferences
  hasFilters: boolean
  pagination: PaginationParams
  setPagination: (params: PaginationParams) => void
  sort: UrlSortModel | null
  setSort: (model: UrlSortModel | null) => void
}

/**
 * Combines {@link useUrlFilters} + {@link useUrlPagination} + {@link useUrlSort}
 * for the universal list-page trio. Supersedes `useUrlFiltersAndPagination` by
 * adding **sort** to the composition.
 *
 * Sort, like pagination, lives **outside** the yup schema — it is not a filter,
 * doesn't count toward `hasFilters`, and has its own URL params. Unlike
 * pagination, sort **is** part of the saved preference.
 *
 * All multi-param URL mutations run inside a single `setSearchParams` updater
 * (via the `extendUpdate` mechanism), avoiding the stale-closure problem of
 * chaining separate calls.
 *
 * @example
 * ```tsx
 * const { filters, setFilters, pagination, setPagination, sort, setSort } =
 *   useUrlListParams(filterSchema, {
 *     storageKey: 'orders-filters',
 *     defaultSort: { name: 'date', direction: 'desc' },
 *   })
 * ```
 */
export const useUrlListParams = <T extends yup.AnyObject>(
  schema: yup.ObjectSchema<T>,
  options: UseUrlListParamsOptions = {},
): UseUrlListParamsResult<T> => {
  const {
    defaultLimit,
    offsetParam,
    limitParam,
    defaultSort = null,
    sortParam,
    dirParam,
    resetPaginationOnFilterChange = true,
    ...filterOptions
  } = options

  const replace = filterOptions.replace ?? true
  const resolvedOffsetParam = offsetParam ?? 'offset'
  const resolvedLimitParam = limitParam ?? 'limit'
  const resolvedSortParam = sortParam ?? 'sort'
  const resolvedDirParam = dirParam ?? 'dir'

  const [searchParams, setSearchParams] = useSearchParams()

  // --- Sort, read straight from the URL so its writes can compose with the
  // filter/pagination updates through a single `setSearchParams` updater.
  const sort = useMemo(
    () => readSortFromParams(searchParams, defaultSort, resolvedSortParam, resolvedDirParam),
    [searchParams, defaultSort, resolvedSortParam, resolvedDirParam],
  )

  // The sort params, serialized with the same strip-defaults rule as the URL —
  // folded into the saved preference (sort IS persisted, unlike pagination).
  const sortEntries = useMemo(() => {
    const tmp = new URLSearchParams()
    writeSortToParams(tmp, sort, defaultSort, resolvedSortParam, resolvedDirParam)
    const entries: Record<string, string> = {}
    tmp.forEach((v, k) => {
      entries[k] = v
    })
    return entries
  }, [sort, defaultSort, resolvedSortParam, resolvedDirParam])

  const extraKeys = useMemo(
    () => [resolvedSortParam, resolvedDirParam] as const,
    [resolvedSortParam, resolvedDirParam],
  )
  const extraUrlHasValue = searchParams.has(resolvedSortParam)

  const extraPersist = useMemo<FiltersExtraPersist>(
    () => ({ keys: extraKeys, entries: sortEntries, urlHasValue: extraUrlHasValue }),
    [extraKeys, sortEntries, extraUrlHasValue],
  )

  // --- Reserved-param collision check (dev): a schema field named after one of
  // the reserved pagination/sort params is a consumer bug; behavior is undefined.
  const fields = schema.fields as Record<string, unknown>
  useMemo(() => {
    const reserved = [resolvedOffsetParam, resolvedLimitParam, resolvedSortParam, resolvedDirParam]
    for (const key of Object.keys(fields)) {
      if (reserved.includes(key)) {
        console.error(
          `[useUrlListParams] schema field "${key}" collides with a reserved URL param ` +
            `(offset/limit/sort/dir). Rename the field or the param — behavior is undefined.`,
        )
      }
    }
  }, [fields, resolvedOffsetParam, resolvedLimitParam, resolvedSortParam, resolvedDirParam])

  const [filters, setFiltersInner, resetInner, preferencesInner, hasFilters] = useUrlFilters(schema, {
    ...filterOptions,
    extraPersist,
  })

  const [pagination, setPagination] = useUrlPagination({
    defaultLimit,
    offsetParam,
    limitParam,
    replace,
  })

  // --- extendUpdate helpers (single-updater composition; see pagination.ts).
  const clearOffset = useCallback(
    (params: URLSearchParams) => {
      params.delete(resolvedOffsetParam)
    },
    [resolvedOffsetParam],
  )

  const clearOnReset = useCallback(
    (params: URLSearchParams) => {
      if (resetPaginationOnFilterChange) {
        params.delete(resolvedOffsetParam)
        params.delete(resolvedLimitParam)
      }
      params.delete(resolvedSortParam)
      params.delete(resolvedDirParam)
    },
    [resetPaginationOnFilterChange, resolvedOffsetParam, resolvedLimitParam, resolvedSortParam, resolvedDirParam],
  )

  const setFilters = useCallback(
    (updater: FiltersUpdater<T>) => {
      setFiltersInner(updater, resetPaginationOnFilterChange ? clearOffset : undefined)
    },
    [setFiltersInner, resetPaginationOnFilterChange, clearOffset],
  )

  const reset = useCallback(() => {
    resetInner(clearOnReset)
  }, [resetInner, clearOnReset])

  // Re-sorting reorders the whole result set, so page N of the old order is
  // meaningless — `setSort` always clears the offset (unconditionally).
  const setSort = useCallback(
    (model: UrlSortModel | null) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          writeSortToParams(next, model, defaultSort, resolvedSortParam, resolvedDirParam)
          next.delete(resolvedOffsetParam)
          return next
        },
        { replace },
      )
    },
    [setSearchParams, defaultSort, resolvedSortParam, resolvedDirParam, resolvedOffsetParam, replace],
  )

  const preferences = useMemo<FiltersPreferences>(
    () => ({
      enabled: preferencesInner.enabled,
      setEnabled: preferencesInner.setEnabled,
      matches: preferencesInner.matches,
      save: preferencesInner.save,
      restore: () => {
        preferencesInner.restore(resetPaginationOnFilterChange ? clearOffset : undefined)
      },
    }),
    [preferencesInner, resetPaginationOnFilterChange, clearOffset],
  )

  return {
    filters,
    setFilters,
    reset,
    preferences,
    hasFilters,
    pagination,
    setPagination,
    sort,
    setSort,
  }
}
