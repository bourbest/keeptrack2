import type { ColumnDef } from '../types'

/** Resolve a cell's value: `getValue(row)` when defined, else `row[name]`. */
export const resolveValue = <TRow,>(row: TRow, column: ColumnDef<TRow>): unknown => {
  if (typeof column.getValue === 'function') return column.getValue(row)
  return (row as Record<string, unknown>)[column.name]
}

/** A value is "empty" when it is `null`, `undefined`, or `''`. */
export const isEmptyValue = (value: unknown): boolean =>
  value === null || value === undefined || value === ''

/** Fallback warning when a typed formatter can't handle a value. */
export const warnBadValue = (type: string, value: unknown): void => {
  console.error(`[DataGrid] '${type}' column received an unformattable value:`, value)
}

/**
 * Props every per-type cell component receives. `value` is the resolved,
 * non-empty cell value; `formatted` is the `getFormatted` output when the
 * column set it (cells render `formatted` in place of their default text but
 * keep their chrome).
 */
export interface TypeCellProps<TRow, TColumn extends ColumnDef<TRow> = ColumnDef<TRow>> {
  value: unknown
  formatted: React.ReactNode | undefined
  row: TRow
  column: TColumn
}
