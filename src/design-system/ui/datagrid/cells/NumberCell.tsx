import { memo } from 'react'
import type { TypeCellProps } from './cellHelpers'

/** Plain number cell — identity, string-coerced. Format via `getFormatted`. */
const NumberCellImpl = <TRow,>({ value, formatted }: TypeCellProps<TRow>) => (
  <>{formatted ?? String(value)}</>
)

export const NumberCell = memo(NumberCellImpl) as typeof NumberCellImpl
