import { Chip, type ChipProps } from '@mui/material'
import Icon from '../components/Icon'
import { getEnumDescriptor } from './registry'
import type { EnumObject } from './types'
import { useEnumLabel } from './useEnumLabel'

export interface EnumChipProps<E extends EnumObject> extends Omit<ChipProps, 'color' | 'label' | 'icon'> {
  /** The registered enum set. */
  set: E
  /** An enum member — constrained to the set, so an out-of-set value won't compile. */
  value: E[keyof E]
}

/**
 * Status pill — looks up `{ color, icon, label }` for `value` in the registered
 * `set` and renders the themed soft `<Chip>`. The single source shared with
 * `EnumBanner` and the DataGrid `enum` column, so they can never disagree. Falls
 * back to a plain chip of the raw value if the set/value isn't registered.
 * `size` (and any other `ChipProps`) is the caller's to pass — the grid sends
 * `size="small"`; standalone it defaults to MUI's medium.
 */
export const EnumChip = <E extends EnumObject>({ set, value, ...props }: EnumChipProps<E>) => {
  const enumLabel = useEnumLabel()
  const descriptor = getEnumDescriptor(set, value)
  if (!descriptor) return <Chip label={String(value)} {...props} />
  return (
    <Chip
      color={descriptor.color}
      icon={descriptor.icon ? <Icon icon={descriptor.icon} size="sm" /> : undefined}
      label={enumLabel(set, value)}
      {...props}
    />
  )
}
