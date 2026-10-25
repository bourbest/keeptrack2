export { default as FeatureSwitchProvider } from './FeatureSwitchProvider'
export type { FeatureSwitchProviderProps } from './FeatureSwitchProvider'
export { deriveFlags, featureSwitchesQueryKey } from './flags'
export type { FeatureFlags, FlagName, FeatureSwitchContextValue } from './types'

// Raw flag readers (`useFeatureFlags`, `useFeatureSwitch`, `useFeatureSwitchInfo`,
// `useFlagsError`, `useFeatureSwitchContext`) are intentionally NOT exported:
// apps must gate on `useCan` / `<Guard>` so every access check flows through the
// one anti-drift path. They remain internal for `useCan`/`Guard` to consume.
