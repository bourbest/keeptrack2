import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { getEnumDescriptor } from './registry'
import type { EnumObject } from './types'

/**
 * An enum member's translated label: its registered `labelKey` in the set's own
 * namespace, or the raw value when the set doesn't know it. The one lookup `EnumChip`,
 * `EnumStepper` and the grid card's `+N` chip share, so a chip and its text stand-in
 * can never read differently.
 */
export const useEnumLabel = () => {
  // Default namespace, like the descriptors: a `labelKey` with no `ns` resolves in the app's.
  const { t } = useTranslation()
  return useCallback(
    (set: EnumObject, value: string): string => {
      const descriptor = getEnumDescriptor(set, value)
      return descriptor ? String(t(descriptor.labelKey, { ns: descriptor.ns })) : value
    },
    [t],
  )
}
