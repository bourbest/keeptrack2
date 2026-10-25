import type { FeatureSwitch } from '@ds/core/types'
import type { FeatureFlags } from './types'

/**
 * Query key for the feature-switch fetch — namespaced so it never collides with
 * app keys. Exported so apps can invalidate it (e.g. after toggling a switch in
 * an admin UI).
 */
export const featureSwitchesQueryKey = ['@ds/ui', 'featureSwitches'] as const

const camelCase = (id: string): string => id.charAt(0).toLowerCase() + id.slice(1)

/**
 * Derive the typed `FeatureFlags` lookup from the raw `FeatureSwitch[]` by
 * camelCasing each (PascalCase) switch ID. This is the entire replacement for
 * every app's hand-written `FeatureFlags` class. Keys declared in the augmented
 * interface but absent from the payload read as `undefined` → falsy → off.
 */
export const deriveFlags = (switches: readonly FeatureSwitch[]): FeatureFlags =>
  Object.fromEntries(switches.map((s) => [camelCase(s.id), s.isActivated])) as FeatureFlags

/** The all-off default: no flags known (fetch pending/errored, or no provider). */
export const EMPTY_FLAGS = {} as FeatureFlags

/** Floor for the server-driven auto-refresh, so a past/misconfigured date can't hot-loop. */
export const MIN_FLAG_REFRESH_MS = 60_000

/**
 * ms until the next feature-switch refresh, from a payload's `nextRefreshDate`
 * relative to `now` — floored at {@link MIN_FLAG_REFRESH_MS}. Returns `false`
 * (React Query's "don't poll") when no date is present. Accepts a `Date` or an
 * ISO string, since JSON transport turns the `Date` into a string.
 */
export const nextRefreshDelay = (
  next: Date | string | null | undefined,
  now: number,
): number | false => (next ? Math.max(new Date(next).getTime() - now, MIN_FLAG_REFRESH_MS) : false)
