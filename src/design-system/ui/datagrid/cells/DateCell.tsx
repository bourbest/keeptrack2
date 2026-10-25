import { format } from '@ds/core/date'
import { memo } from 'react'
import { warnBadValue, type TypeCellProps } from './cellHelpers'

/** Date + time cell, formatted with the locale short date/time (`Pp`). Locale comes
 *  from the date-fns default set by `DateFnsLocaleProvider` (in the DS theme). */
const DateCellImpl = <TRow,>({ value, formatted }: TypeCellProps<TRow>) => {
  if (formatted !== undefined) return <>{formatted}</>
  const date = value instanceof Date ? value : new Date(value as string)
  if (Number.isNaN(date.getTime())) {
    warnBadValue('date', value)
    return <>{String(value)}</>
  }
  return <>{format(date, 'Pp')}</>
}

export const DateCell = memo(DateCellImpl) as typeof DateCellImpl
