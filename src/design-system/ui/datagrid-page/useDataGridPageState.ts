import * as yup from '@ds/core/yup'
import { useCallback, useMemo } from 'react'
import type { SortModel } from '../datagrid'
import { valuesEqual } from '../filters'
import { useUrlListParams, type UseUrlListParamsOptions } from '../listParams'
import type { UrlSortModel } from '../sort'
import type { DataGridPageController } from './types'

export interface DataGridPageStateConfig<TRow, TFilters extends yup.AnyObject> {
  schema: yup.ObjectSchema<TFilters>
  /** Search field: explicit name, `false` to opt out, or undefined for the implicit `'search'`. */
  searchField?: (keyof TFilters & string) | false
  /** Tab field: explicit name, `false` to opt out, or undefined for the implicit `'tab'`. */
  tabsField?: (keyof TFilters & string) | false
  defaultSort?: SortModel<TRow> | null
  initialFilters?: Partial<TFilters>
  excludeFromPreferences?: readonly string[]
  /** Forwarded URL-state options (storageKey, preferencesEnabledKey, defaultLimit, params, …). */
  urlOptions: Omit<
    UseUrlListParamsOptions,
    'defaultSort' | 'initialFilters' | 'excludeFromPreferences'
  >
}

export interface DataGridPageState<TRow, TFilters extends yup.AnyObject> {
  controller: DataGridPageController<TRow, TFilters>
  /** Resolved search field name, or undefined when the page has no search. */
  searchFieldName?: keyof TFilters & string
  tabsFieldName?: keyof TFilters & string
  /** Schema field names managed by the filter dialog (everything but search + tab). */
  dialogFields: (keyof TFilters & string)[]
  /** Schema defaults — the empty state each field is measured against. */
  defaults: Record<string, unknown>
}

/**
 * Internal: runs `useUrlListParams` plus the schema partitioning and produces
 * the `DataGridPage` controller. NOT exported from the package — `useUrlListParams`
 * is the public building block for custom list pages.
 */
export const useDataGridPageState = <TRow, TFilters extends yup.AnyObject>(
  config: DataGridPageStateConfig<TRow, TFilters>,
): DataGridPageState<TRow, TFilters> => {
  const { schema, searchField, tabsField, defaultSort, initialFilters, excludeFromPreferences, urlOptions } =
    config

  const fields = schema.fields as Record<string, unknown>

  // Resolve the search field name: explicit `false` → none; explicit name → that
  // field if it exists (dev error otherwise); undefined → `'search'` when present.
  const searchFieldName = useMemo<(keyof TFilters & string) | undefined>(() => {
    if (searchField === false) return undefined
    if (typeof searchField === 'string') {
      if (searchField in fields) return searchField
      console.error(
        `[DataGridPage] searchField "${String(searchField)}" is not a field on the schema — treating the page as having no search.`,
      )
      return undefined
    }
    return 'search' in fields ? ('search' as keyof TFilters & string) : undefined
  }, [searchField, fields])

  // Resolve the tab field the same way: explicit `false` → none; explicit name →
  // that field if it exists (dev error otherwise); undefined → `'tab'` when present.
  const tabsFieldName = useMemo<(keyof TFilters & string) | undefined>(() => {
    if (tabsField === false) return undefined
    if (typeof tabsField === 'string') {
      if (tabsField in fields) return tabsField
      console.error(
        `[DataGridPage] tabsField "${String(tabsField)}" is not a field on the schema — treating the page as having no tabs.`,
      )
      return undefined
    }
    return 'tab' in fields ? ('tab' as keyof TFilters & string) : undefined
  }, [tabsField, fields])

  // The search field never belongs in a saved preference (free-text search lives
  // in shareable URLs, not yesterday's preference) — auto-merge it into excludes.
  const mergedExcludes = useMemo<readonly string[]>(() => {
    const base = excludeFromPreferences ?? []
    if (searchFieldName && !base.includes(searchFieldName)) return [...base, searchFieldName]
    return base
  }, [excludeFromPreferences, searchFieldName])

  const { filters, setFilters, reset, preferences, hasFilters, pagination, setPagination, sort, setSort } =
    useUrlListParams(schema, {
      ...urlOptions,
      // SortModel<TRow> ⊆ UrlSortModel; what comes back out of the URL is trusted as-is.
      defaultSort: (defaultSort ?? null) as UrlSortModel | null,
      initialFilters: initialFilters as Record<string, unknown> | undefined,
      excludeFromPreferences: mergedExcludes,
    })

  const defaults = useMemo<Record<string, unknown>>(
    () => (schema.getDefault() ?? {}) as Record<string, unknown>,
    [schema],
  )

  const dialogFields = useMemo<(keyof TFilters & string)[]>(
    () =>
      Object.keys(fields).filter(
        (k) => k !== searchFieldName && k !== tabsFieldName,
      ) as (keyof TFilters & string)[],
    [fields, searchFieldName, tabsFieldName],
  )

  const activeFilterCount = useMemo(() => {
    const f = filters as Record<string, unknown>
    return dialogFields.reduce((n, key) => (valuesEqual(f[key], defaults[key]) ? n : n + 1), 0)
  }, [dialogFields, filters, defaults])

  // The grid re-types the row-agnostic URL sort as the grid's `SortModel<TRow>`
  // with one cast at the URL boundary.
  const sortModel = sort as SortModel<TRow> | null
  const setSortModel = setSort as (model: SortModel<TRow> | null) => void

  // Reset filters to the `initialFilters` preset (the landing state): every
  // schema field back to its default, then the preset values on top. One atomic
  // `setFilters` (offset reset rides along; sort untouched).
  const resetToInitial = useCallback(() => {
    const patch: Record<string, unknown> = {}
    for (const key of Object.keys(fields)) patch[key] = defaults[key]
    Object.assign(patch, initialFilters ?? {})
    setFilters(() => patch as Partial<TFilters>)
  }, [fields, defaults, initialFilters, setFilters])

  const controller = useMemo<DataGridPageController<TRow, TFilters>>(
    () => ({
      filters,
      pagination,
      sortModel,
      setFilters,
      setPagination,
      setSortModel,
      reset,
      resetToInitial,
      hasFilters,
      activeFilterCount,
      preferences,
    }),
    [
      filters,
      pagination,
      sortModel,
      setFilters,
      setPagination,
      setSortModel,
      reset,
      resetToInitial,
      hasFilters,
      activeFilterCount,
      preferences,
    ],
  )

  return {
    controller,
    searchFieldName,
    tabsFieldName,
    dialogFields,
    defaults,
  }
}
