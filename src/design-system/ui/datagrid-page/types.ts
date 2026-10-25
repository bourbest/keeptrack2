import type * as yup from '@ds/core/yup'
import type { DialogProps } from '@mui/material'
import type { ReactNode, Ref } from 'react'
import type { FieldValues, Resolver } from 'react-hook-form'
import type { DataGridPagedProps, SortModel } from '../datagrid'
import type { FormDialogContentContext } from '../dialog'
import type { FiltersPreferences, FiltersUpdater } from '../filters'
import type { UseUrlListParamsOptions } from '../listParams'
import type { PaginationParams } from '../pagination'

/** Grid props the wrapper owns and consumers cannot pass. */
export type OwnedGridProps =
  | 'rows'
  | 'loading'
  | 'pagination'
  | 'onPaginationChange'
  | 'paginated'
  | 'hasFilters'
  | 'sortModel'
  | 'onSortModelChange'

/**
 * The single argument passed to `useData`. Referentially stable between renders
 * when nothing changed — safe as a queryKey element.
 */
export interface DataGridPageQueryParams<TRow, TFilters extends yup.AnyObject> {
  filters: TFilters
  pagination: PaginationParams
  sortModel: SortModel<TRow> | null
}

/**
 * What `useData` must return. Typed structurally so the direct return of
 * `useQuery` (`UseQueryResult<TRow[]>`) is assignable — `@ds/ui` does NOT
 * depend on `@tanstack/react-query` for this. Extra members are ignored.
 */
export interface DataGridPageQueryResult<TRow> {
  /** The current page of rows. `undefined` while nothing has loaded yet. */
  data: TRow[] | undefined
  /**
   * True during the first fetch, while there is no data to show yet. This is
   * `useQuery`'s `isLoading` (`isPending && isFetching`), so a disabled query
   * with no data reports `false` rather than a stuck-forever loading state.
   * Background refetches (data already present) do not raise it.
   */
  isLoading: boolean
}

export interface DataGridPageTab {
  /** Value written to the tab filter field. Must be valid per the schema. */
  value: string
  /** Tab label. ReactNode so labels can carry counts, icons, etc. */
  label: ReactNode
}

/**
 * Subset of `FormDialogOptions` the consumer controls on the filter dialog.
 * Everything else (`defaultValues`, `onSubmit`, `successMessage`,
 * `confirmLabel`, `additionalActions`) is owned by the wrapper, which opens the
 * dialog via `edit()` so Apply is dirty-gated.
 */
export interface DataGridPageFilterForm<TFilters extends FieldValues> {
  /** The dialog body. Renders inputs for the dialog-managed fields. */
  content: (ctx: FormDialogContentContext<TFilters, void, TFilters>) => ReactNode
  /**
   * Optional RHF resolver for cross-field validation of the filter form.
   * Reserved: `useFormDialog` currently builds its resolver from a yup schema,
   * so this is accepted but not yet wired. (See SPEC "Filters button + dialog".)
   */
  resolver?: Resolver<TFilters>
  /** Dialog title. Default: `t('global:dataGridPage.filters')`. */
  title?: ReactNode
  maxWidth?: DialogProps['maxWidth']
  fullWidth?: boolean
  /**
   * Per-field formatters for the active-filter chip row. Keyed by
   * dialog-managed field name; each receives that field's current, non-default
   * value and returns the chip's display content.
   *
   * - A field with no entry falls back to the field's yup `.label()` (when set)
   *   plus the serialized value: `"Status: active"`.
   * - Returning `null` / `undefined` suppresses that field's chip even when the
   *   field is active. The field still counts toward `activeFilterCount`.
   * - For stable identity, define the map at module scope or via `useMemo`.
   */
  renderChip?: Partial<
    Record<keyof TFilters & string, (value: TFilters[keyof TFilters]) => ReactNode>
  >
}

/**
 * The internal URL-state controller, surfaced through the escape hatches
 * (`useDataGridPageContext` / `controllerRef`). The object and each function on
 * it are referentially stable between renders when nothing changed.
 */
export interface DataGridPageController<TRow, TFilters extends yup.AnyObject> {
  // --- query inputs (what useData receives, same references) ---
  filters: TFilters
  pagination: PaginationParams
  sortModel: SortModel<TRow> | null

  // --- mutations ---
  setFilters: (updater: FiltersUpdater<TFilters>) => void
  setPagination: (params: PaginationParams) => void
  setSortModel: (model: SortModel<TRow> | null) => void
  /** Clears filters, pagination, AND sort (back to `defaultSort`). */
  reset: () => void
  /**
   * Restores the filters to the `initialFilters` preset — the page's default
   * *landing* state — clearing every other field to its schema default. When no
   * `initialFilters` is configured this is equivalent to clearing the filters.
   * Pagination resets to the first page; sort is untouched.
   */
  resetToInitial: () => void

  // --- derived state ---
  /** From `useUrlFilters` — any schema field differs from its default (search and tab included). */
  hasFilters: boolean
  /**
   * Count of dialog-managed fields (schema minus search minus tab) whose value
   * differs from the schema default. Drives the Filters button badge.
   */
  activeFilterCount: number

  // --- preferences (sort included) ---
  preferences: FiltersPreferences
}

// The wrapper always paginates, so it names the paginated branch of the grid's
// props union directly. `Omit` does not distribute over a union and would
// silently collapse it to the keys the branches share.
export type DataGridPageProps<TRow, TFilters extends yup.AnyObject> = Omit<
  DataGridPagedProps<TRow>,
  OwnedGridProps
> &
  Omit<UseUrlListParamsOptions, 'defaultSort' | 'excludeFromPreferences' | 'initialFilters'> & {
    /**
     * The filter schema. Must be referentially stable (module scope by
     * convention).
     */
    schema: yup.ObjectSchema<TFilters>

    /**
     * The data source. A **hook** (it calls `useQuery` or equivalent): the prop
     * name starts with `use` so the `react-hooks` lint recognizes the call, and
     * the component invokes it unconditionally on every render.
     */
    useData: (
      params: DataGridPageQueryParams<TRow, TFilters>,
    ) => DataGridPageQueryResult<TRow>

    /**
     * Schema field bound to the search bar. Default: `'search'`. Set to `false`
     * to declare the page has no search. When the named field does not exist on
     * the schema, the page behaves as if `false`. The search field is
     * automatically added to `excludeFromPreferences`.
     */
    searchField?: (keyof TFilters & string) | false

    /**
     * Schema field the tabs drive. Default: `'tab'` (implicit, like
     * `searchField`). Set to `false` to opt out, or name another field to
     * override. When the named field does not exist on the schema, the page
     * behaves as if there are no tabs (dev `console.error`). The field's schema
     * default is the default tab. Pair it with `tabs` (the option list) — one
     * without the other is a dev `console.error`.
     */
    tabsField?: (keyof TFilters & string) | false

    /** Row-typed default sort. Optional. Must be referentially stable. */
    defaultSort?: SortModel<TRow> | null

    /**
     * An initial preset of **active** filters, seeded into the URL on first
     * load. Distinct from the schema defaults (the empty state). Clearing a
     * seeded field returns to the empty state, not to this preset. Must be
     * referentially stable (module scope or `useMemo`).
     */
    initialFilters?: Partial<TFilters>

    /**
     * Additional fields to exclude from the saved preference, merged with the
     * auto-excluded search field. Must be referentially stable.
     */
    excludeFromPreferences?: readonly string[]

    /**
     * Extra loading signal OR-ed with the query's `isLoading` (e.g. a dependent
     * mutation in flight).
     */
    loading?: boolean

    /** Action buttons anchored to the top-right of the toolbar. Free-form ReactNode. */
    actions?: ReactNode

    /** Filter tabs rendered between the toolbar and the grid (pure filter UI). */
    tabs?: DataGridPageTab[]

    /**
     * Filter-dialog configuration. When omitted, the Filters button is not
     * rendered (a page can be search + tabs only).
     */
    filterForm?: DataGridPageFilterForm<TFilters>

    /**
     * Dock the filter form as a popover anchored **under the Filters button**
     * instead of the centered dialog (same fields, Apply / Reset, dirty-gating).
     * Falls back to the dialog on small screens, where a popover would be cramped.
     * Default: `false` (centered dialog).
     */
    dock?: boolean

    /** Placeholder for the search input. Default: `t('global:dataGridPage.searchPlaceholder')`. */
    searchPlaceholder?: string

    /** Hide the search bar even when the schema has a search field. */
    hideSearch?: boolean

    /** Suppress the active-filter chip row. */
    hideFilterChips?: boolean

    /**
     * Escape hatch: receives the internal controller so a parent can read or
     * mutate the page's URL state imperatively. `null` before mount. Most pages
     * use `useDataGridPageContext()` from a slot instead.
     */
    controllerRef?: Ref<DataGridPageController<TRow, TFilters> | null>
  }
