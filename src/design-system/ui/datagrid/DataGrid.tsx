import { Box, Table, TableBody, TableCell, TableContainer, TableRow, useMediaQuery } from '@mui/material'
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStickyOffset } from '../stickyOffset'
import { Caption } from '../typography'
import { buildCardLayout } from './cardLayout'
import { DataGridCard } from './DataGridCard'
import { DataGridDetailRow } from './DataGridDetail'
import { DataGridGroupRow } from './DataGridGroupRow'
import { DataGridGroupStrip } from './DataGridGroupStrip'
import { DataGridHeader } from './DataGridHeader'
import { DataGridPagination } from './DataGridPagination'
import { DataGridRow } from './DataGridRow'
import { DataGridCardsSkeleton, DataGridSkeleton } from './DataGridSkeleton'
import { DataGridToolbar } from './DataGridToolbar'
import { usePageStickyHeader } from './pageStickyHeader'
import { useRowStyles } from './rowStyles'
import { DETAIL_WIDTH_VAR, type GroupIndent } from './styled'
import { groupCheckState, selectedGroupKeys, toggleGroup } from './groupSelection'
import type { DataGridProps, Group, RowId, RowStyle, SelectableMode, SelectionModel } from './types'
import { DENSE_ROW_HEIGHT, ROW_HEIGHT, useGridColumns } from './useGridColumns'

const DEFAULT_PAGE_SIZE_OPTIONS = [25, 50, 100]

/** Card-mode spacing, in theme units — between cards, and between them and the bands above/below. */
const CARD_GAP = 1.5

const asCss = (value: number | string): string => (typeof value === 'number' ? `${value}px` : value)

/** Consumer mistakes the grid renders through anyway, but that break selection, collapse or a value. */
const reportGroupMistakes = <TRow,>(groups: Group<TRow>[], columnNames: ReadonlySet<string>, getId: (row: TRow) => RowId) => {
  const keys = new Set<string>()
  const owners = new Map<RowId, string>()
  for (const group of groups) {
    if (keys.has(group.key)) console.error(`[DataGrid] group key "${group.key}" is used by more than one group — keys must be unique.`)
    keys.add(group.key)
    for (const row of group.rows) {
      const id = getId(row)
      const owner = owners.get(id)
      if (owner === undefined) owners.set(id, group.key)
      else if (owner !== group.key)
        console.error(`[DataGrid] group "${group.key}" repeats row ${String(id)}, already in group "${owner}" — a row belongs to one group.`)
    }
    for (const name of Object.keys(group.values ?? {})) {
      if (!columnNames.has(name)) console.error(`[DataGrid] group "${group.key}" has a value for "${name}", which names no column.`)
    }
  }
}

export const DataGrid = <TRow,>({
  rows: rowsProp,
  groups: groupsProp,
  columns,
  dataSourceIdKey,
  loading = false,
  hasFilters = false,
  headerSticky = false,
  headerStickyOffset,
  square = false,
  dense = false,
  toolbar,
  columnControl = false,
  cardBelow = 'md',
  actionMenuBelow = 'lg',
  alwaysActionMenu = false,
  paginated = true,
  sortModel,
  onSortModelChange,
  visibilityModel,
  onVisibilityModelChange,
  selectable = false,
  selectionModel = [],
  onSelectionModelChange,
  isRowSelectable,
  getRowStyle,
  pagination,
  onPaginationChange,
  canChangePageSize = false,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  getRowDetail,
}: DataGridProps<TRow>) => {
  const { t } = useTranslation('global')

  // Groups are the consumer's; every row-keyed concern below works on them flattened.
  const groups = groupsProp
  const rows = useMemo(() => (groupsProp ? groupsProp.flatMap((g) => g.rows) : (rowsProp ?? [])), [groupsProp, rowsProp])

  const selectionEnabled = selectable !== false
  const selectionMode: SelectableMode = selectable === 'multi' ? 'multi' : 'single'

  const idKey = (dataSourceIdKey ?? 'id') as keyof TRow & string
  const getId = useCallback((row: TRow): RowId => (row as Record<string, RowId>)[idKey], [idKey])

  const resolvedColumns = useGridColumns(columns, visibilityModel)

  // Keyed on the names, so an inline `columns` array doesn't repeat the report every render.
  const columnNames = columns.map((c) => c.name).join('\n')
  useEffect(() => {
    if (groups) reportGroupMistakes(groups, new Set(columnNames.split('\n')), getId)
  }, [groups, columnNames, getId])

  // --- Responsive layout. Two media-query subscriptions, both via the callback
  // form (no useTheme): one switches to card mode, one collapses row actions into
  // an overflow menu. `undefined` already resolved to the default breakpoint
  // (destructuring above); an explicit `false` disables the feature. The hook
  // always needs a valid breakpoint, so a disabled feature feeds it a throwaway
  // value whose result is gated out below.
  const cardModeEnabled = cardBelow !== false
  const actionMenuEnabled = actionMenuBelow !== false
  const belowCard = useMediaQuery((theme) => theme.breakpoints.down(cardModeEnabled ? cardBelow : 'md'))
  const belowAction = useMediaQuery((theme) => theme.breakpoints.down(actionMenuEnabled ? actionMenuBelow : 'lg'))

  const isCard = cardModeEnabled && belowCard
  const actionsCollapsed = alwaysActionMenu || (actionMenuEnabled && belowAction)
  const cardLayout = useMemo(() => buildCardLayout(resolvedColumns), [resolvedColumns])

  // --- Row visual state. One memoized pass producing primitives per row; a grid
  // without `getRowStyle` pays nothing at all.
  const hasSortableColumn = useMemo(() => columns.some((c) => c.sorted === true), [columns])
  const rowStyles = useRowStyles<TRow, RowStyle<TRow>>(rows, getRowStyle, sortModel, {
    // Keyed on the presence of `pagination`, not the `paginated` flag: a live
    // pagination object means the caller is handing over one page's worth of
    // rows either way, and a run changing at a page seam has no previous row to
    // compare against. The type already blocks it; this backs it up for JS
    // callers and prop spreads.
    paginated: pagination !== undefined,
    grouped: groups !== undefined,
    hasSortableColumn,
  })

  // --- Group collapse. Keyed by group key; every group starts open.
  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(() => new Set())
  const onToggleGroupOpen = useCallback(
    (key: string) =>
      setCollapsedGroups((prev) => {
        const next = new Set(prev)
        if (!next.delete(key)) next.add(key)
        return next
      }),
    [],
  )
  // A shift-range never reaches into a folded group; group checkboxes and select-all still do.
  const visibleRows = useMemo(
    () =>
      groups && collapsedGroups.size > 0
        ? groups.flatMap((g) => (collapsedGroups.has(g.key) ? [] : g.rows))
        : rows,
    [groups, rows, collapsedGroups],
  )

  // --- Selection bookkeeping.
  const selectionSet = useMemo(() => new Set<RowId>(selectionModel), [selectionModel])
  const selectionRef = useRef<SelectionModel>(selectionModel)
  selectionRef.current = selectionModel

  // Group keys ride in a second argument so a group key can never collide with a row id.
  // An ungrouped grid calls back exactly as it always has, with the model alone.
  const emitSelection = useCallback(
    (next: SelectionModel) => {
      if (!onSelectionModelChange) return
      if (!groups) onSelectionModelChange(next)
      else if (selectionMode === 'single') onSelectionModelChange(next, [])
      else onSelectionModelChange(next, selectedGroupKeys(groups, next, getId, isRowSelectable))
    },
    [onSelectionModelChange, groups, selectionMode, getId, isRowSelectable],
  )

  // The anchor a shift-click extends from, and the ids the last extension added
  // — given back when the range shrinks.
  const anchorRef = useRef<RowId | null>(null)
  const rangeAddedRef = useRef<readonly RowId[]>([])

  const onToggleRow = useCallback(
    (row: TRow, extend = false) => {
      if (!onSelectionModelChange) return
      const id = getId(row)
      const current = selectionRef.current
      const anchor = anchorRef.current

      if (selectionMode === 'multi' && extend && anchor !== null) {
        const anchorIndex = visibleRows.findIndex((r) => getId(r) === anchor)
        const clickedIndex = visibleRows.findIndex((r) => getId(r) === id)
        // An unreachable anchor falls through to a plain toggle.
        if (anchorIndex !== -1 && clickedIndex !== -1) {
          const [from, to] = anchorIndex <= clickedIndex ? [anchorIndex, clickedIndex] : [clickedIndex, anchorIndex]
          const rangeIds = visibleRows
            .slice(from, to + 1)
            .filter((r) => (isRowSelectable ? isRowSelectable(r) : true))
            .map(getId)

          const givenBack = new Set(rangeAddedRef.current)
          const next = current.filter((x) => !givenBack.has(x))
          const selected = new Set(next)
          const added: RowId[] = []
          for (const rangeId of rangeIds) {
            if (selected.has(rangeId)) continue
            next.push(rangeId)
            selected.add(rangeId)
            added.push(rangeId)
          }
          rangeAddedRef.current = added
          emitSelection(next)
          return
        }
      }

      anchorRef.current = id
      rangeAddedRef.current = []
      const has = current.includes(id)
      if (selectionMode === 'single') {
        emitSelection(has ? [] : [id])
      } else {
        emitSelection(has ? current.filter((x) => x !== id) : [...current, id])
      }
    },
    [onSelectionModelChange, emitSelection, getId, selectionMode, visibleRows, isRowSelectable],
  )

  const selectableRows = useMemo(
    () => rows.filter((row) => (isRowSelectable ? isRowSelectable(row) : true)),
    [rows, isRowSelectable],
  )
  const someSelected = selectableRows.some((row) => selectionSet.has(getId(row)))

  // Multi-mode select-all / clear (replaces the header checkbox): "Select all"
  // selects every selectable row on the page; once any are selected it flips to
  // "Clear selection" and empties the model.
  const onSelectAllToggle = useCallback(() => {
    anchorRef.current = null
    rangeAddedRef.current = []
    emitSelection(someSelected ? [] : selectableRows.map(getId))
  }, [emitSelection, someSelected, selectableRows, getId])

  const onToggleGroup = useCallback(
    (group: Group<TRow>) => {
      anchorRef.current = null
      rangeAddedRef.current = []
      emitSelection(toggleGroup(group, selectionRef.current, getId, isRowSelectable))
    },
    [emitSelection, getId, isRowSelectable],
  )

  // A group checkbox selects several rows at once, so only multi-select offers one.
  const groupCheckOf = (group: Group<TRow>) =>
    selectionEnabled && selectionMode === 'multi'
      ? groupCheckState(group, selectionSet, getId, isRowSelectable)
      : undefined
  const rowIndexById = useMemo(() => new Map(rows.map((row, i) => [getId(row), i])), [rows, getId])

  // --- Row detail. Keyed by id, so an open row stays open through a re-sort. A
  // closing row stays in the map as `false` until its collapse has run, so its
  // region outlives the animation; then it is dropped and unmounts.
  const detailColumn = getRowDetail !== undefined
  // Detail owns the click of every row that has one, so selection needs a control of
  // its own — but only once some row actually has a detail to own it with. With no
  // rows (loading) there is nothing to judge, so the column stays and nothing shifts.
  const hasAnyDetail = useMemo(
    () => getRowDetail !== undefined && (rows.length === 0 || rows.some((row) => getRowDetail(row) !== undefined)),
    [rows, getRowDetail],
  )
  const selectionColumn = hasAnyDetail && selectionEnabled
  const [details, setDetails] = useState<ReadonlyMap<RowId, boolean>>(() => new Map())
  const gridId = useId()
  const regionIdOf = (id: RowId) => `${gridId}detail-${encodeURIComponent(String(id))}`

  const onToggleDetail = useCallback(
    (row: TRow) => {
      const id = getId(row)
      setDetails((prev) => new Map(prev).set(id, prev.get(id) !== true))
    },
    [getId],
  )

  const onDetailExited = useCallback(
    (id: RowId) =>
      setDetails((prev) => {
        if (prev.get(id) !== false) return prev
        const next = new Map(prev)
        next.delete(id)
        return next
      }),
    [],
  )

  useEffect(() => {
    setDetails((prev) => {
      if (prev.size === 0) return prev
      const present = new Set(rows.map(getId))
      const next = new Map([...prev].filter(([id]) => present.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [rows, getId])

  // --- Empty / skeleton states.
  // A grouped grid is empty only without groups: an empty server group still has its header.
  const isEmpty = !loading && (groups ? groups.length === 0 : rows.length === 0)
  const totalColumns = resolvedColumns.length + (detailColumn ? 1 : 0) + (selectionColumn ? 1 : 0)

  // Rendering still honours `paginated={false}` as the switch that turns the
  // footer, filler rows and reserved height off.
  const paging = paginated && pagination ? pagination : undefined

  const emptyMessage = useMemo(() => {
    if (paging && paging.offset !== 0) return t('dataGrid.noItemsOnPage')
    if (hasFilters) return t('dataGrid.noResultsForFilter')
    return t('dataGrid.noResults')
  }, [paging, hasFilters, t])

  const skeletonRowCount = paging ? paging.limit : rows.length || 5

  // Measure the real body-row height so filler rows and the reserved minHeight
  // match it exactly — otherwise multi-line rows (e.g. `titleSubtitle`) are
  // taller than the default and the grid changes height on a short (last) page.
  // Rows in a grid are structurally uniform, so one measurement applies to all.
  const bodyRef = useRef<HTMLTableSectionElement>(null)
  const [rowHeight, setRowHeight] = useState(dense ? DENSE_ROW_HEIGHT : ROW_HEIGHT)
  useLayoutEffect(() => {
    if (loading || rows.length === 0) return
    const firstRow = bodyRef.current?.querySelector('tr')
    const measured = firstRow instanceof HTMLElement ? firstRow.offsetHeight : 0
    if (measured > 0 && measured !== rowHeight) setRowHeight(measured)
  }, [rows, loading, resolvedColumns, rowHeight, dense])

  const minHeight = paging && !groups ? paging.limit * rowHeight : undefined

  // Children line up under the label: past the chevron, plus the group checkbox when it
  // shares the lead cell (no selection column of its own).
  const childIndent: GroupIndent = selectionEnabled && selectionMode === 'multi' && !selectionColumn ? 'check' : 'toggle'

  const renderTableRow = (row: TRow, index: number, indented?: GroupIndent) => {
    const id = getId(row)
    const detail = getRowDetail?.(row)
    const detailState = details.get(id)
    const regionId = detail !== undefined ? regionIdOf(id) : undefined
    return (
      <Fragment key={String(id)}>
        <DataGridRow
          row={row}
          columns={resolvedColumns}
          rowIndex={index + 1}
          selectable={selectionEnabled}
          isSelected={selectionSet.has(id)}
          rowSelectable={isRowSelectable ? isRowSelectable(row) : true}
          rowPalette={rowStyles?.palettes[index]}
          boundaries={rowStyles?.boundaries?.[index]}
          onToggleRow={onToggleRow}
          actionsCollapsed={actionsCollapsed}
          dense={dense}
          detailColumn={detailColumn}
          selectionColumn={selectionColumn}
          detailRegionId={regionId}
          detailExpanded={detailState === true}
          onToggleDetail={onToggleDetail}
          indented={indented}
        />
        {regionId !== undefined && detailState !== undefined && (
          <DataGridDetailRow
            rowId={id}
            regionId={regionId}
            open={detailState}
            onExited={onDetailExited}
            colSpan={totalColumns}
            selected={selectionSet.has(id)}
          >
            {detail}
          </DataGridDetailRow>
        )}
      </Fragment>
    )
  }

  // --- The sticky stack. Both bands stick to the page's scrollport, never to the
  // grid: a grid that owned a scroll region of its own put a second scrollbar
  // inside the page's. Offsets compose — the app publishes its fixed-chrome
  // height, the toolbar rests below that, the header row below the toolbar — so
  // a banner or a wrapping toolbar shifts everything under it without any band
  // knowing about the others. The toolbar's height is measured, never assumed.
  const publishedOffset = useStickyOffset()
  const chromeOffset = headerStickyOffset ?? publishedOffset
  const toolbarRef = useRef<HTMLDivElement>(null)
  const [toolbarHeight, setToolbarHeight] = useState(0)

  const showSelectionZone = selectionEnabled && selectionMode === 'multi'
  const showColumnControl = columnControl && !!onVisibilityModelChange
  const showToolbar = showSelectionZone || !!toolbar || showColumnControl
  // Cards already no-op sorting, pinning and sticky; the toolbar follows.
  const stickyBands = headerSticky && !isCard

  useLayoutEffect(() => {
    const element = toolbarRef.current
    if (!element || !stickyBands) {
      setToolbarHeight(0)
      return
    }
    // Fractional: the header rests on the toolbar's bottom edge to the sub-pixel.
    const measure = () => setToolbarHeight(element.getBoundingClientRect().height)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [stickyBands, showToolbar])

  // The header row can't be CSS-sticky — see `usePageStickyHeader` — so it is moved
  // to follow the page, resting on the line just under the toolbar.
  const containerRef = useRef<HTMLDivElement>(null)
  const tableRef = useRef<HTMLTableElement>(null)
  const headRef = useRef<HTMLTableSectionElement>(null)
  const headSx = usePageStickyHeader({
    enabled: stickyBands,
    containerRef,
    tableRef,
    headRef,
    stickyTop:
      typeof chromeOffset === 'number' ? chromeOffset + toolbarHeight : `calc(${chromeOffset} + ${toolbarHeight}px)`,
  })

  // The detail region is pinned to the scroll area's visible width; see `DataGridDetailRow`.
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [detailWidth, setDetailWidth] = useState<number>()
  useLayoutEffect(() => {
    const element = scrollerRef.current
    if (!element || !detailColumn || isCard) return
    const measure = () => setDetailWidth(element.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [detailColumn, isCard])

  const emptyState = (
    <Box role="status" sx={{ textAlign: 'center', py: 6 }}>
      <Caption>{emptyMessage}</Caption>
    </Box>
  )

  const gridToolbar = showToolbar && (
    <DataGridToolbar
      rootRef={toolbarRef}
      stickyTop={stickyBands ? asCss(chromeOffset) : undefined}
      showSelection={showSelectionZone}
      someSelected={someSelected}
      selectedCount={selectionModel.length}
      selectAllDisabled={selectableRows.length === 0}
      onSelectAllToggle={onSelectAllToggle}
      toolbar={toolbar}
      columns={columns}
      showColumnControl={showColumnControl}
      visibilityModel={visibilityModel}
      onVisibilityModelChange={onVisibilityModelChange}
    />
  )

  const paginationFooter = paging && onPaginationChange && (
    <DataGridPagination
      pagination={paging}
      onPaginationChange={onPaginationChange}
      // A server returning groups pages by group.
      rowsLength={groups ? groups.length : rows.length}
      loading={loading}
      canChangePageSize={canChangePageSize}
      pageSizeOptions={pageSizeOptions}
      // In card mode the bar has no container around it, so it keeps the full
      // card surface and reads as one more card in the stack.
      standalone={isCard}
      square={square}
    />
  )

  const renderCard = (row: TRow, index: number) => {
    const id = getId(row)
    const detail = getRowDetail?.(row)
    const detailState = details.get(id)
    return (
      <DataGridCard
        key={String(id)}
        row={row}
        layout={cardLayout}
        rowIndex={index + 1}
        selectable={selectionEnabled}
        isSelected={selectionSet.has(id)}
        rowSelectable={isRowSelectable ? isRowSelectable(row) : true}
        rowPalette={rowStyles?.palettes[index]}
        onToggleRow={onToggleRow}
        actionsCollapsed={actionsCollapsed}
        rowId={id}
        selectionColumn={selectionColumn}
        detailRegionId={detail !== undefined ? regionIdOf(id) : undefined}
        detailExpanded={detailState === true}
        detail={detailState !== undefined ? detail : undefined}
        onToggleDetail={onToggleDetail}
        onDetailExited={onDetailExited}
      />
    )
  }

  // Card mode: reflow each row into a card; sorting/pinning/sticky are no-ops.
  if (isCard) {
    return (
      // One grid over toolbar, cards and footer, so the gap between the last card
      // and the pager is the same one that separates the cards themselves — a
      // margin on any single band would have to be kept in step by hand.
      <Box sx={{ display: 'grid', gap: CARD_GAP }}>
        {gridToolbar}
        <Box sx={{ display: 'grid', gap: CARD_GAP }} aria-busy={loading}>
          {loading ? (
            <DataGridCardsSkeleton rowCount={skeletonRowCount} />
          ) : isEmpty ? (
            emptyState
          ) : (
            groups ? (
              groups.map((group, g) => (
                // Its own grid so the strip's sticky is bounded by this group's cards.
                // A group starts after a wider gap than the one between its own cards.
                <Box key={`group-${group.key}`} sx={{ display: 'grid', gap: CARD_GAP, mt: g === 0 ? 0 : CARD_GAP }}>
                  <DataGridGroupStrip
                    group={group}
                    groupIndex={g + 1}
                    columns={resolvedColumns}
                    layout={cardLayout}
                    check={groupCheckOf(group)}
                    open={!collapsedGroups.has(group.key)}
                    stickyTop={asCss(chromeOffset)}
                    onToggleOpen={onToggleGroupOpen}
                    onToggleSelect={onToggleGroup}
                  />
                  {!collapsedGroups.has(group.key) &&
                    group.rows.map((row) => renderCard(row, rowIndexById.get(getId(row))!))}
                </Box>
              ))
            ) : (
              rows.map((row, index) => renderCard(row, index))
            )
          )}
        </Box>
        {paginationFooter}
      </Box>
    )
  }

  return (
    <TableContainer
      ref={containerRef}
      // Surface — border, radius, shadow, bg, clipped corners — comes from the
      // MuiTableContainer theme override, and the grid never outgrows it: a table
      // wider than the space it was given never paints past its border or drags
      // the page sideways with it.
      //
      // `square` overrides exactly one of those, the radius, for a host that owns
      // its own edges. The clip stays on, so a square grid still crops its rows to
      // the container — it just crops them to corners that are no longer round.
      sx={
        square || stickyBands
          ? {
              ...(square && { borderRadius: 0 }),
              // The theme's `overflow: hidden` makes the container a scrollport, and
              // a sticky band inside a scrollport resolves against it rather than the
              // page. `clip` crops the same way — rounded corners included — without
              // being one, so the bands reach through to the page's scroller.
              //
              // Not being one also costs the flex/grid item its free `min-width: 0`,
              // so the automatic minimum would be the table's content width and a
              // row parent would widen to it. Restored here by hand.
              ...(stickyBands && { overflowX: 'clip', overflowY: 'clip', minWidth: 0 }),
            }
          : undefined
      }
    >
      {gridToolbar}
      <Box
        // The one horizontal scroller, around the whole table, so header and body
        // scroll sideways together and share every column edge. It never scrolls
        // vertically: no height cap, and `overflow-y: hidden` rather than the `auto`
        // that `overflow-x: auto` would otherwise force — the page owns that axis,
        // and the header follows it by a translation clamped inside the table.
        ref={scrollerRef}
        sx={{
          overflowX: 'auto',
          overflowY: stickyBands ? 'hidden' : 'visible',
          minHeight,
          ...(detailWidth !== undefined && { [DETAIL_WIDTH_VAR]: `${detailWidth}px` }),
        }}
      >
        <Table
          ref={tableRef}
          aria-busy={loading}
          aria-multiselectable={selectionMode === 'multi' ? true : undefined}
          // A sticky `<td>` (a pinned column) is unreliable under `border-collapse:
          // collapse` — the collapsed border model owns the edges, so the cell has
          // nothing of its own to stick. `separate` (with the table's existing zero
          // spacing) renders identically here, since only bottom hairlines are drawn
          // and there is nothing horizontal to merge.
          sx={stickyBands ? { borderCollapse: 'separate' } : undefined}
        >
          <DataGridHeader
            columns={resolvedColumns}
            sortModel={sortModel}
            onSortModelChange={onSortModelChange}
            dense={dense}
            headRef={headRef}
            headSx={headSx}
            detailColumn={detailColumn}
            selectionColumn={selectionColumn}
          />
          <TableBody ref={bodyRef}>
            {loading ? (
              <DataGridSkeleton
                columns={resolvedColumns}
                rowCount={skeletonRowCount}
                dense={dense}
                detailColumn={detailColumn}
                selectionColumn={selectionColumn}
              />
            ) : isEmpty ? (
              <TableRow>
                <TableCell colSpan={totalColumns} sx={{ border: 0 }}>
                  {emptyState}
                </TableCell>
              </TableRow>
            ) : (
              <>
                {groups
                  ? groups.map((group, g) => (
                      <Fragment key={`group-${group.key}`}>
                        <DataGridGroupRow
                          group={group}
                          groupIndex={g + 1}
                          columns={resolvedColumns}
                          selectionColumn={selectionColumn}
                          detailColumn={detailColumn}
                          dense={dense}
                          check={groupCheckOf(group)}
                          open={!collapsedGroups.has(group.key)}
                          onToggleOpen={onToggleGroupOpen}
                          onToggleSelect={onToggleGroup}
                        />
                        {!collapsedGroups.has(group.key) &&
                          group.rows.map((row) => renderTableRow(row, rowIndexById.get(getId(row))!, childIndent))}
                      </Fragment>
                    ))
                  : rows.map((row, index) => renderTableRow(row, index))}
                {/* Pad a short (last) page with empty rows so the body keeps the
                    same height as a full page — the footer never shifts. Grouped
                    pages skip it: header rows make the page's height uneven anyway. */}
                {paging &&
                  !groups &&
                  rows.length < paging.limit &&
                  Array.from({ length: paging.limit - rows.length }, (_, i) => (
                    <TableRow key={`filler-${i}`} style={{ height: rowHeight }}>
                      <TableCell colSpan={totalColumns} sx={{ border: 0, p: 0 }} />
                    </TableRow>
                  ))}
              </>
            )}
          </TableBody>
        </Table>
      </Box>

      {paginationFooter}
    </TableContainer>
  )
}
