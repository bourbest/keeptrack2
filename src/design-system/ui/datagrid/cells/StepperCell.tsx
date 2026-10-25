import { memo } from 'react'
import { EnumStepper } from '../../enum'
import type { ColumnDefByType } from '../types'
import type { TypeCellProps } from './cellHelpers'

/**
 * Stepper cell — renders `<EnumStepper>` for the column's `set` and the row's
 * enum value, so the grid dot-stepper reads the same registry as a standalone
 * one. `getState` supplies the per-row blocked/rejected modifier, `getSteps` the per-row flow.
 */
const StepperCellImpl = <TRow,>({ value, row, column }: TypeCellProps<TRow, ColumnDefByType<TRow>['enumStepper']>) => (
  <EnumStepper
    set={column.set}
    value={value as string}
    steps={column.getSteps?.(row)}
    state={column.getState?.(row)}
  />
)

export const StepperCell = memo(StepperCellImpl) as typeof StepperCellImpl
