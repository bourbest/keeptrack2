import type { FeatureSwitchInfo } from '@ds/core/types'
import type { AnyError } from '../error'

/**
 * Boolean feature-flag set. Ships deliberately **empty** — consuming apps fill it
 * via declaration merging (`declare module '@ds/ui'`), the same pattern MUI uses
 * for `BreakpointOverrides`. Keys are the **camelCase** form of the backend switch
 * IDs (PascalCase per the team convention): `'UseCustomFlashPlan'` → `useCustomFlashPlan`.
 * See user/SPEC.md.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- augmentation target, intentionally empty
export interface FeatureFlags {}

type BooleanKeys<T> = { [K in keyof T]-?: T[K] extends boolean ? K : never }[keyof T]

/** Names of boolean flags on `FeatureFlags`. `never` until the app augments it. */
export type FlagName = BooleanKeys<FeatureFlags>

/** Value carried by `FeatureSwitchContext`. */
export interface FeatureSwitchContextValue {
  /**
   * The typed flag lookup — always the resolved values. `FeatureSwitchProvider`
   * is a blocking gate, so descendants never see an unsettled flag set; a `false`
   * is a real "off", never "still loading".
   */
  flags: FeatureFlags
  /** The raw payload (`null` when no fetcher was given) — for admin UIs listing all switches. */
  featureSwitchInfo: FeatureSwitchInfo | null
  /** The flag-fetch error, if any — exposed for apps that want to surface it. */
  flagsError: AnyError
}
