import { formatCurrencyNoDecimals } from '@ds/core/utils'
import { memo } from 'react'
import { warnBadValue, type TypeCellProps } from './cellHelpers'

/** Currency without decimals, CAD, locale-driven. */
const CurrencyCellImpl = <TRow,>({ value, formatted }: TypeCellProps<TRow>) => {
  if (formatted !== undefined) return <>{formatted}</>
  if (typeof value !== 'number') {
    warnBadValue('currency', value)
    return <>{String(value)}</>
  }
  return <>{formatCurrencyNoDecimals(value)}</>
}

export const CurrencyCell = memo(CurrencyCellImpl) as typeof CurrencyCellImpl
