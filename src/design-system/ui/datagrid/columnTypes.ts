import type { ColumnType, ColumnTypeBehavior } from './types'

/**
 * Runtime behavior keyed by column type. Layout-only metadata
 * (`defaultAlign`, `defaultHeader`, `pinSide`); the actual cell rendering
 * lives in `cells/` and is mapped in `cells/index.ts`.
 *
 * To add a new type: add a variant to `ColumnDefByType`, an entry here, and a
 * cell component — no change to `DataGrid.tsx` itself.
 */
export const columnTypeRegistry: Record<ColumnType, ColumnTypeBehavior> = {
  string: { defaultAlign: 'left', pinSide: 'left' },
  number: { defaultAlign: 'right', pinSide: 'left' },
  currency: { defaultAlign: 'right', pinSide: 'left' },
  currencydecimal: { defaultAlign: 'right', pinSide: 'left' },
  date: { defaultAlign: 'left', pinSide: 'left' },
  dateonly: { defaultAlign: 'left', pinSide: 'left' },
  reference: { defaultAlign: 'left', pinSide: 'left' },
  title: { defaultAlign: 'left', pinSide: 'left' },
  titleSubtitle: { defaultAlign: 'left', pinSide: 'left' },
  enumChip: { defaultAlign: 'left', pinSide: 'left' },
  enumStepper: { defaultAlign: 'left', pinSide: 'left' },
  action: {
    pinSide: 'right',
    defaultHeaderKey: 'dataGrid.actions',
  },
}

/** Resolve the column type tag, defaulting an absent `type` to `'string'`. */
export const resolveColumnType = (type: ColumnType | undefined): ColumnType => type ?? 'string'
