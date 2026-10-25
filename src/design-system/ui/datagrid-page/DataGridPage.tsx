import type * as yup from '@ds/core/yup'
import { Stack, useMediaQuery } from '@mui/material'
import { useEffect, useImperativeHandle, useMemo, useState, type ReactNode } from 'react'
import type { DefaultValues, FieldValues, UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ActionButton } from '../button'
import { DataGrid, type DataGridPagedProps } from '../datagrid'
import { useFormDialog } from '../dialog'
import type { FiltersUpdater } from '../filters'
import { DataGridPageProvider } from './context'
import { DataGridFilterPopover } from './DataGridFilterPopover'
import { DataGridPageFilterChips } from './DataGridPageFilterChips'
import { DataGridPageTabs } from './DataGridPageTabs'
import { DataGridPageToolbar } from './DataGridPageToolbar'
import type { DataGridPageProps } from './types'
import { useDataGridPageState } from './useDataGridPageState'

// Search and tab filter fields are string-valued by schema; read them as text
// without risking an `[object Object]` stringification of a non-string value.
const asText = (v: unknown): string => (typeof v === 'string' ? v : '')

/**
 * A complete filtered-list page in one component: a search bar, a filter-dialog
 * button, page-level action buttons, a removable active-filter chip row, filter
 * tabs, and the grid — all backed by URL state (filters + pagination + sort).
 *
 * The consumer provides the filter `schema`, a `useData` query hook, `columns`,
 * the filter form, the tab list, and the action buttons; the wrapper owns the
 * chrome, the URL plumbing, and the data threading. See `SPEC.md`.
 */
export const DataGridPage = <TRow, TFilters extends yup.AnyObject>(props: DataGridPageProps<TRow, TFilters>) => {
  const { t } = useTranslation('global')

  const {
    schema,
    useData,
    searchField,
    tabsField,
    defaultSort,
    initialFilters,
    excludeFromPreferences,
    loading: loadingProp,
    actions,
    tabs,
    filterForm,
    dock,
    searchPlaceholder,
    hideSearch,
    hideFilterChips,
    controllerRef,
    // URL-state options
    storageKey,
    preferencesEnabledKey,
    replace,
    resetPaginationOnFilterChange,
    defaultLimit,
    offsetParam,
    limitParam,
    sortParam,
    dirParam,
    // everything else passes through to the grid
    ...gridProps
  } = props

  const { controller, searchFieldName, tabsFieldName, dialogFields, defaults } = useDataGridPageState<TRow, TFilters>({
    schema,
    searchField,
    tabsField,
    defaultSort,
    initialFilters,
    excludeFromPreferences,
    urlOptions: {
      storageKey,
      preferencesEnabledKey,
      replace,
      resetPaginationOnFilterChange,
      defaultLimit,
      offsetParam,
      limitParam,
      sortParam,
      dirParam,
    },
  })

  const { filters, setFilters, pagination, setPagination, sortModel, setSortModel, hasFilters } = controller

  // Expose the controller to parents rendered *outside* this subtree.
  useImperativeHandle(controllerRef, () => controller, [controller])

  // --- Data threading. `useData` is a hook — called unconditionally, every render.
  const queryParams = useMemo(() => ({ filters, pagination, sortModel }), [filters, pagination, sortModel])
  const { data, isLoading } = useData(queryParams)
  const rows = data ?? []
  const loading = isLoading || !!loadingProp

  // --- Filter dialog. Owned config; the consumer controls only `content` /
  // `title` / `maxWidth` / `fullWidth` / `renderChip`. Opened via `edit()` so
  // Apply is dirty-gated.
  const allFieldNames = useMemo(() => Object.keys(schema.fields), [schema])
  // Form-state snapshots for the footer actions: the empty state (every field at
  // its schema default) and the preset (empty + `initialFilters` on top).
  // A field with no schema default is cleared to `null`, not `undefined`: under
  // `reset(..., { keepDefaultValues: true })` RHF substitutes the kept default
  // for an `undefined` value, so clearing such a field would silently snap back
  // to its open-time value. `null` is a real, defined empty the inputs render
  // blank and `setFilters` strips from the URL.
  const emptyValues = useMemo(
    () => Object.fromEntries(allFieldNames.map((key) => [key, defaults[key] ?? null])),
    [allFieldNames, defaults],
  )
  const presetValues = useMemo(
    () => ({ ...emptyValues, ...(initialFilters ?? {}) }),
    [emptyValues, initialFilters],
  )
  const filterDialog = useFormDialog<TFilters, void, TFilters>({
    title: filterForm?.title ?? t('dataGridPage.filters'),
    confirmLabel: t('apply'),
    maxWidth: filterForm?.maxWidth,
    fullWidth: filterForm?.fullWidth,
    successMessage: false,
    // Snapshot of ALL current filters (search + tab ride along invisibly).
    defaultValues: () => filters as DefaultValues<TFilters>,
    content: (ctx) => filterForm?.content(ctx) ?? null,
    additionalActions: (ctx) => {
      // `reset(values, { keepDefaultValues: true })` overwrites the displayed
      // field values AND keeps the open-time snapshot as the dirty baseline, so
      // the inputs visibly update *and* the (dirty-gated) Apply lights up.
      // Nothing touches the URL until Apply.
      const form = ctx.form as unknown as UseFormReturn<FieldValues>
      return (
        <Stack direction="row" spacing={1}>
          <ActionButton
            tone="destructive"
            onClick={() => form.reset(emptyValues as FieldValues, { keepDefaultValues: true })}
          >
            {t('dataGridPage.clearFilters')}
          </ActionButton>
          {initialFilters && (
            <ActionButton
              onClick={() => form.reset(presetValues as FieldValues, { keepDefaultValues: true })}
            >
              {t('dataGridPage.resetFilters')}
            </ActionButton>
          )}
        </Stack>
      )
    },
    // On Apply, write the whole snapshot back through one atomic URL update.
    onSubmit: (data) => {
      setFilters(data as FiltersUpdater<TFilters>)
      return data
    },
  })

  // --- Dev config checks. `tabs` (the option list) and a resolved tab field go
  // together: tabs without a field, or a field without tabs, is a misconfig.
  useEffect(() => {
    if (tabs && !tabsFieldName) {
      console.error(
        '[DataGridPage] `tabs` was provided but no tab field resolved — the schema has no `tab` field; set `tabsField`.',
      )
    }
    if (!tabs && tabsFieldName) {
      console.error(
        '[DataGridPage] a tab field is set but no `tabs` were provided — pass `tabs`, or set `tabsField={false}`.',
      )
    }
    if (tabs && tabsFieldName) {
      const defaultTab = defaults[tabsFieldName]
      if (defaultTab !== undefined && !tabs.some((tab) => tab.value === defaultTab)) {
        console.error(
          `[DataGridPage] the tab field's schema default (${JSON.stringify(defaultTab)}) is not among the provided tabs.`,
        )
      }
    }
  }, [tabs, tabsFieldName, defaults])

  const filterValues = filters as Record<string, unknown>
  const hasSearch = !!searchFieldName && !hideSearch
  const searchValue = searchFieldName ? asText(filterValues[searchFieldName]) : ''
  const showChips = !!filterForm && !hideFilterChips && controller.activeFilterCount > 0

  // Filter presentation: dock the form as a popover under the Filters button on
  // wide screens; fall back to the centered dialog on small screens (a popover
  // would be cramped) — so `dock` means "docked on desktop, dialog on mobile".
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null)
  const compact = useMediaQuery((theme) => theme.breakpoints.down('sm'))
  const useDock = !!dock && !compact
  const openFilters = (anchorEl: HTMLElement) => {
    if (useDock) setFilterAnchor(anchorEl)
    else void filterDialog.edit()
  }

  return (
    <DataGridPageProvider value={controller}>
      <Stack spacing={2}>
        <DataGridPageToolbar
          hasSearch={hasSearch}
          searchValue={searchValue}
          onSearchChange={(value) => {
            if (searchFieldName) setFilters({ [searchFieldName]: value } as FiltersUpdater<TFilters>)
          }}
          searchPlaceholder={searchPlaceholder}
          showFilters={!!filterForm}
          activeFilterCount={controller.activeFilterCount}
          onOpenFilters={openFilters}
          actions={actions}
        />

        {showChips && (
          <DataGridPageFilterChips
            dialogFields={dialogFields}
            filters={filterValues}
            defaults={defaults}
            schema={schema}
            renderChip={filterForm?.renderChip as Record<string, (value: unknown) => ReactNode> | undefined}
            setFilters={setFilters as (updater: FiltersUpdater<Record<string, unknown>>) => void}
          />
        )}

        {tabs && tabsFieldName && (
          <DataGridPageTabs
            tabs={tabs}
            value={asText(filterValues[tabsFieldName])}
            onChange={(value) => setFilters({ [tabsFieldName]: value } as FiltersUpdater<TFilters>)}
          />
        )}

        <DataGrid<TRow>
          {...(gridProps as Omit<DataGridPagedProps<TRow>, 'rows' | 'pagination' | 'onPaginationChange'>)}
          rows={rows}
          loading={loading}
          hasFilters={hasFilters}
          pagination={pagination}
          onPaginationChange={setPagination}
          sortModel={sortModel}
          onSortModelChange={setSortModel}
        />

        {useDock && filterForm && (
          <DataGridFilterPopover<TFilters>
            open={!!filterAnchor}
            anchorEl={filterAnchor}
            onClose={() => setFilterAnchor(null)}
            title={filterForm.title ?? t('dataGridPage.filters')}
            filterForm={filterForm}
            filters={filters}
            emptyValues={emptyValues as unknown as TFilters}
            presetValues={presetValues as unknown as TFilters}
            hasPreset={!!initialFilters}
            setFilters={setFilters}
          />
        )}
      </Stack>
    </DataGridPageProvider>
  )
}
