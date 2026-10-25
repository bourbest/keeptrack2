import { TableHead, TableRow, TableSortLabel, type SxProps, type Theme } from '@mui/material'
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { columnTypeRegistry } from './columnTypes'
import { HeaderCell, ToggleCell } from './styled'
import { type ResolvedColumn } from './useGridColumns'
import type { SortModel } from './types'

interface DataGridHeaderProps<TRow> {
  columns: ResolvedColumn<TRow>[]
  /** Absent means the grid's order is inherent — no column renders a sort label. */
  sortModel?: SortModel<TRow> | null
  onSortModelChange?: (model: SortModel<TRow> | null) => void
  dense: boolean
  /** The `<thead>`, which a sticky grid moves to follow the page. */
  headRef?: Ref<HTMLTableSectionElement>
  headSx?: SxProps<Theme>
  /** Leading header cell over the rows' detail toggles. */
  detailColumn: boolean
  /** Leading header cell over the rows' selection checkboxes. */
  selectionColumn: boolean
}

export const DataGridHeader = <TRow,>({
  columns,
  sortModel,
  onSortModelChange,
  dense,
  headRef,
  headSx,
  detailColumn,
  selectionColumn,
}: DataGridHeaderProps<TRow>) => {
  const { t } = useTranslation('global')

  // Sorting is opt-in as a whole: without a handler the grid has no sort state
  // to move, so a column declaring `sorted: true` still renders as plain text.
  const sortEnabled = sortModel !== undefined && !!onSortModelChange

  const handleSort = (name: keyof TRow & string) => {
    if (!onSortModelChange) return
    if (sortModel?.name === name) {
      onSortModelChange(sortModel.direction === 'asc' ? { name, direction: 'desc' } : null)
    } else {
      onSortModelChange({ name, direction: 'asc' })
    }
  }

  return (
    <TableHead ref={headRef} sx={headSx}>
      <TableRow>
        {selectionColumn && <ToggleCell dense={dense} aria-label={t('dataGrid.selection')} />}
        {detailColumn && <ToggleCell dense={dense} aria-label={t('dataGrid.details')} />}
        {columns.map((r) => {
          const { column } = r
          const behavior = columnTypeRegistry[r.type]
          const label =
            column.header ??
            (behavior.defaultHeaderKey ? t(behavior.defaultHeaderKey as 'dataGrid.actions') : '')
          const content = column.renderHeader ? column.renderHeader(column) : label
          const sortable = sortEnabled && column.sorted === true
          const active = sortable && sortModel?.name === column.name
          const direction = active && sortModel ? sortModel.direction : 'asc'

          return (
            <HeaderCell
              key={column.name}
              cellAlign={r.align}
              isAction={r.isAction}
              pinned={r.pinned}
              pinSide={r.pinSide}
              pinOffset={r.pinOffset}
              dense={dense}
              colWidth={r.column.width}
              colMinWidth={r.column.minWidth}
              sortDirection={active ? direction : false}
              aria-sort={
                sortable ? (active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none') : undefined
              }
            >
              {sortable ? (
                <TableSortLabel
                  active={active}
                  direction={direction}
                  onClick={() => handleSort(column.name as keyof TRow & string)}
                >
                  {content}
                </TableSortLabel>
              ) : (
                content
              )}
            </HeaderCell>
          )
        })}
      </TableRow>
    </TableHead>
  )
}
