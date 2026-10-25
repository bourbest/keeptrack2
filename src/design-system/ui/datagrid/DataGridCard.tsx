import { Card, CardContent, Divider, Stack } from '@mui/material'
import { memo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { CardLayout } from './cardLayout'
import { DataGridCardContent } from './DataGridCardContent'
import { DataGridCardHeader, hasCardHeader } from './DataGridCardHeader'
import { DataGridCardDetail } from './DataGridDetail'
import { unselectableText } from './styled'
import type { RowId, RowPalette } from './types'

export interface DataGridCardProps<TRow> {
  row: TRow
  layout: CardLayout<TRow>
  rowIndex: number
  selectable: boolean
  isSelected: boolean
  rowSelectable: boolean
  rowPalette?: RowPalette
  onToggleRow: (row: TRow, extend: boolean) => void
  /** Whether row actions collapse into an overflow menu (grid-wide). */
  actionsCollapsed: boolean
  rowId: RowId
  /** Selection is on a checkbox, because detail owns the card click (grid-wide). */
  selectionColumn: boolean
  /** This card's detail region id; absent when the row has no detail. */
  detailRegionId?: string
  detailExpanded: boolean
  /** The detail content — passed only while its region is mounted, so a closed card stays memoized. */
  detail?: ReactNode
  onToggleDetail: (row: TRow) => void
  onDetailExited: (id: RowId) => void
}

const DataGridCardImpl = <TRow,>({
  row,
  layout,
  rowIndex,
  selectable,
  isSelected,
  rowSelectable,
  rowPalette,
  onToggleRow,
  actionsCollapsed,
  rowId,
  selectionColumn,
  detailRegionId,
  detailExpanded,
  detail,
  onToggleDetail,
  onDetailExited,
}: DataGridCardProps<TRow>) => {
  const { t } = useTranslation('global')
  const { content } = layout
  const hasDetail = detailRegionId !== undefined
  // The detail wins the card click; a card without one still selects on it.
  const selectsOnClick = !hasDetail && selectable && rowSelectable
  const clickable = hasDetail || selectsOnClick
  // The same answer the header uses to render nothing, so the divider never separates air.
  const hasHeader = hasCardHeader(row, layout, selectionColumn || hasDetail)

  return (
    <Card
      onClick={(event) => {
        if (hasDetail) onToggleDetail(row)
        else if (selectsOnClick) onToggleRow(row, event.shiftKey)
      }}
      aria-selected={selectable ? isSelected : undefined}
      aria-label={selectsOnClick ? t('dataGrid.selectRow', { rowIndex }) : undefined}
      sx={{
        cursor: clickable ? 'pointer' : 'default',
        ...(clickable && { userSelect: 'none' }),
        ...(isSelected && { borderColor: 'primary.main', bgcolor: 'action.selected' }),
        ...(rowPalette && { borderLeftWidth: 4, borderLeftColor: `${rowPalette}.main` }),
      }}
    >
      {/* Greying lives on the content, not the card, so an open detail keeps its own colors. */}
      <CardContent sx={selectable && !rowSelectable ? unselectableText : undefined}>
        <Stack spacing={1.5}>
          {hasHeader && (
            <DataGridCardHeader
              row={row}
              layout={layout}
              rowIndex={rowIndex}
              selectable={selectable}
              isSelected={isSelected}
              rowSelectable={rowSelectable}
              selectionColumn={selectionColumn}
              actionsCollapsed={actionsCollapsed}
              detailRegionId={detailRegionId}
              detailExpanded={detailExpanded}
              onToggleRow={onToggleRow}
              onToggleDetail={onToggleDetail}
            />
          )}
          {hasHeader && content.length > 0 && <Divider />}
          {content.length > 0 && <DataGridCardContent row={row} columns={content} />}
        </Stack>
      </CardContent>
      {hasDetail && detail !== undefined && (
        <DataGridCardDetail rowId={rowId} regionId={detailRegionId} open={detailExpanded} onExited={onDetailExited}>
          {detail}
        </DataGridCardDetail>
      )}
    </Card>
  )
}

const areEqual = <TRow,>(prev: DataGridCardProps<TRow>, next: DataGridCardProps<TRow>): boolean =>
  prev.row === next.row &&
  prev.layout === next.layout &&
  prev.isSelected === next.isSelected &&
  prev.rowSelectable === next.rowSelectable &&
  prev.rowPalette === next.rowPalette &&
  prev.rowIndex === next.rowIndex &&
  prev.selectable === next.selectable &&
  prev.actionsCollapsed === next.actionsCollapsed &&
  prev.onToggleRow === next.onToggleRow &&
  prev.rowId === next.rowId &&
  prev.selectionColumn === next.selectionColumn &&
  prev.detailRegionId === next.detailRegionId &&
  prev.detailExpanded === next.detailExpanded &&
  prev.detail === next.detail &&
  prev.onToggleDetail === next.onToggleDetail &&
  prev.onDetailExited === next.onDetailExited

export const DataGridCard = memo(DataGridCardImpl, areEqual) as typeof DataGridCardImpl
