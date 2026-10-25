import type { SxProps, Theme } from '@mui/material'
import { memo } from 'react'
import DataField, { DATA_FIELD_VALUE_CLASS } from '../components/DataField'
import { FieldGrid } from '../field-grid'
import { CellContent } from './cells/CellContent'
import { isEmptyValue, resolveValue } from './cells/cellHelpers'
import type { ResolvedColumn } from './useGridColumns'

// One line per value; a long one ends in an ellipsis rather than growing the card.
const TRUNCATE: SxProps<Theme> = {
  [`& .${DATA_FIELD_VALUE_CLASS}`]: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
}

interface DataGridCardContentProps<TRow> {
  row: TRow
  columns: ResolvedColumn<TRow>[]
}

/**
 * The card's content: every column the header doesn't claim, label over value, two
 * columns at any width. Values are left-aligned whatever the column's own `align` —
 * that alignment sizes a shared table column and means nothing in a field.
 */
const DataGridCardContentImpl = <TRow,>({ row, columns }: DataGridCardContentProps<TRow>) => (
  <FieldGrid columns={2}>
    {columns.map(({ column }) => {
      const wraps = (column.type === undefined || column.type === 'string') && column.wrap === true
      // `CellContent` renders nothing for an empty value without a placeholder, which
      // `DataField` can't see through — so the empty case reaches it as `null`.
      const empty = !column.renderCell && column.emptyPlaceholder == null && isEmptyValue(resolveValue(row, column))
      return (
        <DataField
          key={column.name}
          label={column.header ?? column.name}
          value={empty ? null : <CellContent row={row} column={column} align="left" />}
          span={wraps ? 'full' : undefined}
          sx={wraps ? undefined : TRUNCATE}
        />
      )
    })}
  </FieldGrid>
)

export const DataGridCardContent = memo(DataGridCardContentImpl) as typeof DataGridCardContentImpl
