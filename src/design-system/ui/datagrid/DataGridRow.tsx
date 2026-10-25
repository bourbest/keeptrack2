import { memo, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionsCell } from './cells/ActionsCell'
import { CellContent } from './cells/CellContent'
import { resolveValue } from './cells/cellHelpers'
import { DetailToggle, SelectCheckbox } from './DataGridDetail'
import { BodyCell, DataGridRowRoot, ToggleCell, type GroupIndent } from './styled'
import type { ColumnDefByType, RowPalette } from './types'
import { type ResolvedColumn } from './useGridColumns'

export interface DataGridRowProps<TRow> {
  row: TRow
  columns: ResolvedColumn<TRow>[]
  /** 1-based position on the current page (for the row's selection aria-label). */
  rowIndex: number
  selectable: boolean
  isSelected: boolean
  /** `isRowSelectable` result (true when the prop is omitted). */
  rowSelectable: boolean
  rowPalette?: RowPalette
  /**
   * `'|'`-joined stripe palette keys when this row starts one or more runs.
   * A string rather than an array so the row's memo comparison stays a
   * primitive compare.
   */
  boundaries?: string
  /** `extend` is the shift modifier — select from the anchor row to this one. */
  onToggleRow: (row: TRow, extend: boolean) => void
  /** Whether row actions collapse into an overflow menu (grid-wide). */
  actionsCollapsed: boolean
  /** Tightened spacing (grid-wide). */
  dense: boolean
  /** The grid has a detail column (grid-wide). */
  detailColumn: boolean
  /** Selection is on a checkbox column, because detail owns the row click (grid-wide). */
  selectionColumn: boolean
  /** This row's detail region id; absent when the row has no detail. */
  detailRegionId?: string
  detailExpanded: boolean
  onToggleDetail: (row: TRow) => void
  /** The row sits in a group: its first data cell is indented under the group label. */
  indented?: GroupIndent
}

export interface BodyCellLayout {
  ellipsis: boolean
  adjusted?: boolean
  /** Native tooltip for text that may truncate. */
  title?: string
  actionCell: boolean
}

/**
 * A body cell's layout, shared by child and group rows so their columns size alike.
 * `readValue` is called only for a cell that may truncate.
 */
export const bodyCellLayout = <TRow,>(r: ResolvedColumn<TRow>, readValue: () => unknown): BodyCellLayout => {
  const { column } = r
  // Text cells truncate with an ellipsis by default; `wrap` opts back into
  // multi-line. Non-string types (chips, dates, two-line cells) never truncate.
  const ellipsis = !r.isAction && (column.type === undefined || column.type === 'string') && column.wrap !== true
  let title: string | undefined
  if (ellipsis) {
    const raw = readValue()
    if (typeof raw === 'string' || typeof raw === 'number') title = String(raw)
  }
  return { ellipsis, adjusted: column.isAdjusted, title, actionCell: r.isAction }
}

const DataGridRowImpl = <TRow,>({
  row,
  columns,
  rowIndex,
  selectable,
  isSelected,
  rowSelectable,
  rowPalette,
  boundaries,
  onToggleRow,
  actionsCollapsed,
  dense,
  detailColumn,
  selectionColumn,
  detailRegionId,
  detailExpanded,
  onToggleDetail,
  indented,
}: DataGridRowProps<TRow>) => {
  const { t } = useTranslation('global')
  const hasDetail = detailRegionId !== undefined
  // The detail wins the row click; a row without one still selects on it.
  const selectsOnClick = !hasDetail && selectable && rowSelectable
  const clickable = hasDetail || selectsOnClick

  const handleRowClick = (event: MouseEvent<HTMLTableRowElement>) => {
    if (hasDetail) onToggleDetail(row)
    else if (selectsOnClick) onToggleRow(row, event.shiftKey)
  }

  return (
    <DataGridRowRoot
      selected={isSelected}
      rowPalette={rowPalette}
      boundaries={boundaries}
      dense={dense}
      clickable={clickable}
      unselectableRow={selectable && !rowSelectable}
      onClick={handleRowClick}
      aria-selected={selectable ? isSelected : undefined}
      aria-label={selectsOnClick ? t('dataGrid.selectRow', { rowIndex }) : undefined}
    >
      {selectionColumn && (
        <ToggleCell dense={dense}>
          <SelectCheckbox
            checked={isSelected}
            disabled={!rowSelectable}
            rowIndex={rowIndex}
            onToggle={(extend) => onToggleRow(row, extend)}
          />
        </ToggleCell>
      )}
      {detailColumn && (
        <ToggleCell dense={dense}>
          {hasDetail && (
            <DetailToggle
              expanded={detailExpanded}
              regionId={detailRegionId}
              rowIndex={rowIndex}
              onToggle={() => onToggleDetail(row)}
            />
          )}
        </ToggleCell>
      )}
      {columns.map((r, i) => {
        const { column } = r

        if (r.isAction) {
          return (
            <BodyCell
              key={column.name}
              actionCell
              dense={dense}
              pinned={r.pinned}
              pinSide={r.pinSide}
              pinOffset={r.pinOffset}
            >
              <ActionsCell
                row={row}
                column={column as ColumnDefByType<TRow>['action']}
                collapsed={actionsCollapsed}
                selectable={selectable}
              />
            </BodyCell>
          )
        }

        const layout = bodyCellLayout(r, () => (column.renderCell ? undefined : resolveValue(row, column)))

        return (
          <BodyCell
            key={column.name}
            cellAlign={r.align}
            ellipsis={layout.ellipsis}
            adjusted={layout.adjusted}
            dense={dense}
            indent={i === 0 ? indented : undefined}
            pinned={r.pinned}
            pinSide={r.pinSide}
            pinOffset={r.pinOffset}
            title={layout.title}
          >
            <CellContent row={row} column={column} align={r.align} />
          </BodyCell>
        )
      })}
    </DataGridRowRoot>
  )
}

const areEqual = <TRow,>(prev: DataGridRowProps<TRow>, next: DataGridRowProps<TRow>): boolean =>
  prev.row === next.row &&
  prev.columns === next.columns &&
  prev.isSelected === next.isSelected &&
  prev.rowSelectable === next.rowSelectable &&
  prev.rowPalette === next.rowPalette &&
  prev.boundaries === next.boundaries &&
  prev.rowIndex === next.rowIndex &&
  prev.selectable === next.selectable &&
  prev.actionsCollapsed === next.actionsCollapsed &&
  prev.dense === next.dense &&
  prev.onToggleRow === next.onToggleRow &&
  prev.detailColumn === next.detailColumn &&
  prev.selectionColumn === next.selectionColumn &&
  prev.detailRegionId === next.detailRegionId &&
  prev.detailExpanded === next.detailExpanded &&
  prev.onToggleDetail === next.onToggleDetail &&
  prev.indented === next.indented

export const DataGridRow = memo(DataGridRowImpl, areEqual) as typeof DataGridRowImpl
