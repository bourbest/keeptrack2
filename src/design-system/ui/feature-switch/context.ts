import { createContext, useContext } from 'react'
import type { FeatureSwitchInfo } from '@ds/core/types'
import type { AnyError } from '../error'
import type { FeatureSwitchContextValue, FeatureFlags } from './types'

export const FeatureSwitchContext = createContext<FeatureSwitchContextValue | null>(null)

/**
 * Full context value. Throws outside `FeatureSwitchProvider` — a silent default
 * would turn a wiring mistake into "all flags off everywhere", which is much
 * harder to diagnose.
 */
export const useFeatureSwitchContext = (): FeatureSwitchContextValue => {
  const ctx = useContext(FeatureSwitchContext)
  if (!ctx) {
    throw new Error('A feature-switch hook was used outside of a <FeatureSwitchProvider>.')
  }
  return ctx
}

/** The typed flag lookup (replaces each app's `useFeatureFlags`). Throws outside the provider. */
export const useFeatureFlags = (): FeatureFlags => useFeatureSwitchContext().flags

/** The raw payload (`null` until loaded) — for admin UIs. Throws outside the provider. */
export const useFeatureSwitchInfo = (): FeatureSwitchInfo | null =>
  useFeatureSwitchContext().featureSwitchInfo

/** The flag-fetch error (`null` when none). Throws outside the provider. */
export const useFlagsError = (): AnyError => useFeatureSwitchContext().flagsError
