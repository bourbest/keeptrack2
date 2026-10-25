import { formatCurrency } from '@ds/core/utils'
import { memo } from 'react'
import { warnBadValue, type TypeCellProps } from './cellHelpers'

/** Currency with two decimals, CAD, locale-driven. */
const CurrencyDecimalCellImpl = <TRow,>({ value, formatted }: TypeCellProps<TRow>) => {
  if (formatted !== undefined) return <>{formatted}</>
  if (typeof value !== 'number') {
    warnBadValue('currencydecimal', value)
    return <>{String(value)}</>
  }
  return <>{formatCurrency(value)}</>
}

export const CurrencyDecimalCell = memo(CurrencyDecimalCellImpl) as typeof CurrencyDecimalCellImpl
