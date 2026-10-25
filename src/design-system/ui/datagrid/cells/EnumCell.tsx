import { memo } from 'react'
import { EnumChip } from '../../enum'
import type { ColumnDefByType } from '../types'
import type { TypeCellProps } from './cellHelpers'

/**
 * Enum cell — renders `<EnumChip>` for the column's `set` and the row's enum
 * value, so grid chips read the same registry as standalone chips/callouts.
 */
const EnumCellImpl = <TRow,>({ value, column }: TypeCellProps<TRow, ColumnDefByType<TRow>['enumChip']>) => (
  // The grid always wants the compact chip; standalone EnumChip defaults to medium.
  <EnumChip set={column.set} value={value as string} size="small" />
)

export const EnumCell = memo(EnumCellImpl) as typeof EnumCellImpl
