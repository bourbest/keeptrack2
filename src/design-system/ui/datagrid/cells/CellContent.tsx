import type React from 'react'
import Help from '../../components/Help'
import { CellContentRow } from '../styled'
import type { Align, ColumnDef } from '../types'
import { CurrencyCell } from './CurrencyCell'
import { CurrencyDecimalCell } from './CurrencyDecimalCell'
import { DateCell } from './DateCell'
import { DateOnlyCell } from './DateOnlyCell'
import { EnumCell } from './EnumCell'
import { NumberCell } from './NumberCell'
import { ReferenceCell } from './ReferenceCell'
import { StepperCell } from './StepperCell'
import { StringCell } from './StringCell'
import { TitleCell } from './TitleCell'
import { TitleSubtitleCell } from './TitleSubtitleCell'
import { isEmptyValue, resolveValue, type TypeCellProps } from './cellHelpers'

interface CellContentProps<TRow> {
  row: TRow
  column: ColumnDef<TRow>
  align: Align
}

/** The column's `getFormatted` output for a non-empty `value`, or undefined when it has none. */
export const formatCellValue = <TRow,>(value: unknown, row: TRow, column: ColumnDef<TRow>): React.ReactNode => {
  const getFmt = column.getFormatted as undefined | ((v: unknown, r: TRow, c: ColumnDef<TRow>) => React.ReactNode)
  return getFmt ? getFmt(value, row, column) : undefined
}

interface CellTooltipProps<TRow> extends CellContentProps<TRow> {
  children: React.ReactNode
}

/** Appends the column's `getTooltip` `<Help>` icon to `children` when the row has one. */
export const CellTooltip = <TRow,>({ row, column, align, children }: CellTooltipProps<TRow>) => {
  const tooltip = column.getTooltip?.(row)
  if (tooltip == null) return <>{children}</>
  return (
    <CellContentRow cellAlign={align}>
      {children}
      <Help title={tooltip} />
    </CellContentRow>
  )
}

/**
 * Shared body-cell content pipeline for every non-action type, in spec order:
 * empty placeholder → `renderCell` → type cell (through its chrome), then the
 * `getTooltip` `<Help>` icon appended for non-empty cells.
 */
export const CellContent = <TRow,>({ row, column, align }: CellContentProps<TRow>) => {
  const value = resolveValue(row, column)

  // 1. Empty value with no custom renderer → placeholder, no tooltip.
  if (isEmptyValue(value) && !column.renderCell) {
    return <>{column.emptyPlaceholder ?? null}</>
  }

  let content: React.ReactNode
  if (column.renderCell) {
    content = column.renderCell(row, column)
  } else {
    const cellProps: TypeCellProps<TRow> = { value, formatted: formatCellValue(value, row, column), row, column }
    content = renderTypeCell(column, cellProps)
  }

  return (
    <CellTooltip row={row} column={column} align={align}>
      {content}
    </CellTooltip>
  )
}

const renderTypeCell = <TRow,>(
  column: ColumnDef<TRow>,
  props: TypeCellProps<TRow>,
): React.ReactNode => {
  switch (column.type) {
    case undefined:
    case 'string':
      return <StringCell {...props} />
    case 'number':
      return <NumberCell {...props} />
    case 'currency':
      return <CurrencyCell {...props} />
    case 'currencydecimal':
      return <CurrencyDecimalCell {...props} />
    case 'date':
      return <DateCell {...props} />
    case 'dateonly':
      return <DateOnlyCell {...props} />
    case 'reference':
      return <ReferenceCell {...props} column={column} />
    case 'title':
      return <TitleCell {...props} />
    case 'titleSubtitle':
      return <TitleSubtitleCell {...props} column={column} />
    case 'enumChip':
      return <EnumCell {...props} column={column} />
    case 'enumStepper':
      return <StepperCell {...props} column={column} />
    default:
      return null
  }
}
