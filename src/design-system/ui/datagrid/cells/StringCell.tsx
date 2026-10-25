import { memo } from 'react'
import type { TypeCellProps } from './cellHelpers'

/** Plain string cell. Ellipsis / alignment are handled by the cell wrapper. */
const StringCellImpl = <TRow,>({ value, formatted }: TypeCellProps<TRow>) => (
  <>{formatted ?? String(value)}</>
)

export const StringCell = memo(StringCellImpl) as typeof StringCellImpl
