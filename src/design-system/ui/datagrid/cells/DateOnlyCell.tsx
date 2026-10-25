import { DateOnly, format } from '@ds/core/date'
import { memo } from 'react'
import { warnBadValue, type TypeCellProps } from './cellHelpers'

/** Date-only cell, formatted with the locale short date (`P`). Locale comes from
 *  the date-fns default set by `DateFnsLocaleProvider` (in the DS theme). */
const DateOnlyCellImpl = <TRow,>({ value, formatted }: TypeCellProps<TRow>) => {
  if (formatted !== undefined) return <>{formatted}</>
  const date = typeof value === 'string' ? new DateOnly(value) : (value as Date)
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    warnBadValue('dateonly', value)
    return <>{String(value)}</>
  }
  return <>{format(date, 'P')}</>
}

export const DateOnlyCell = memo(DateOnlyCellImpl) as typeof DateOnlyCellImpl
