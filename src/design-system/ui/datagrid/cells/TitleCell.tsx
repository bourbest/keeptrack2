import { memo } from 'react'
import { StrongValue } from '../../typography'
import type { TypeCellProps } from './cellHelpers'

/** Emphasized primary label (bold). Single line. */
const TitleCellImpl = <TRow,>({ value, formatted }: TypeCellProps<TRow>) => (
  <StrongValue>{formatted ?? String(value)}</StrongValue>
)

export const TitleCell = memo(TitleCellImpl) as typeof TitleCellImpl
