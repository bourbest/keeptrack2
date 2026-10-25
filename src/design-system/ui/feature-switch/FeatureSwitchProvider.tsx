import { useMemo, type ReactNode } from 'react'
import { skipToken, useQuery } from '@tanstack/react-query'
import type { FeatureSwitchInfo } from '@ds/core/types'
import { useAppInitTask } from '../app-loader'
import { FeatureSwitchContext } from './context'
import { deriveFlags, EMPTY_FLAGS, featureSwitchesQueryKey, nextRefreshDelay } from './flags'
import type { FeatureSwitchContextValue } from './types'

export interface FeatureSwitchProviderProps {
  /**
   * The flag API call — typically
   * `() => apiClient.get<FeatureSwitchInfo>('/FeatureSwitch').then((r) => r.data)`.
   * Owned by the consumer so the library stays agnostic of API clients and auth
   * headers. Identity changes do not retrigger the fetch (treated like a
   * TanStack `queryFn`). Mount this below the auth gate so the fetch runs for an
   * authenticated user.
   *
   * Optional: omit it (an app with no feature switches) and the provider is a
   * **no-op** — no fetch, children render at once, all flags off. Mounting it
   * unconditionally means `useFeatureFlags` / `useFeatureSwitch` never throw for a
   * wiring reason; a `false` flag is just "not on".
   */
  fetchFeatureSwitches?: () => Promise<FeatureSwitchInfo>
  children: ReactNode
}

/**
 * Owns the feature-switch fetch and the `FeatureSwitch[]` → typed-lookup
 * derivation — the standalone "third provider" that keeps `UserProvider` free of
 * flag machinery. A **blocking gate**: it renders nothing (holding the shared
 * `AppLoader` boot splash up) until the fetch settles, so no descendant ever
 * observes unsettled flags — there is no readiness state to handle downstream.
 * On success the derived flags are provided; a failed fetch still opens the gate
 * with all-off (kill-switch-safe), never an infinite splash.
 *
 * Requires a `QueryClientProvider` and an `<AppLoader>` ancestor (both root-level
 * concerns always present in a real app — a missing one is a loud wiring bug).
 * The initial fetch gates; thereafter it auto-refreshes in the background on the
 * cadence the server sets via each payload's `nextRefreshDate` (never re-closing
 * the gate), so a server-side flag change propagates without a reload.
 */
const FeatureSwitchProvider = ({ fetchFeatureSwitches, children }: FeatureSwitchProviderProps) => {
  const { data, isPending, error } = useQuery({
    queryKey: featureSwitchesQueryKey,
    // No fetcher → `skipToken` disables the query (never runs, never settles).
    queryFn: fetchFeatureSwitches ?? skipToken,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    // Server-driven auto-refresh: reschedule from each payload's `nextRefreshDate`
    // so a flag toggled server-side propagates without a reload. This is a
    // background refetch — `isPending` stays false after the first load, so the
    // gate never re-closes and no descendant sees an unsettled flag set. Floored
    // so a past/misconfigured date can't hot-loop; absent date → no polling.
    refetchInterval: (query) => nextRefreshDelay(query.state.data?.nextRefreshDate, Date.now()),
  })

  // Settled = succeeded or errored. With no fetcher the disabled query never
  // settles, so the no-op provider opens the gate at once.
  const settled = fetchFeatureSwitches ? !isPending : true

  const flags = useMemo(() => (data ? deriveFlags(data.featureSwitches) : EMPTY_FLAGS), [data])

  const value = useMemo<FeatureSwitchContextValue>(
    () => ({ flags, featureSwitchInfo: data ?? null, flagsError: error }),
    [flags, data, error],
  )

  // Hold the boot splash while the gate is closed. Requires an <AppLoader>.
  useAppInitTask(settled, 'featureSwitches')

  // Gate: render nothing until flags have settled, so every descendant reads
  // resolved flags — no readiness check exists anywhere downstream.
  if (!settled) return null

  return <FeatureSwitchContext.Provider value={value}>{children}</FeatureSwitchContext.Provider>
}

export default FeatureSwitchProvider
