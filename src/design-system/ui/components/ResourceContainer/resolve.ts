import type { UseQueryResult } from '@tanstack/react-query'
import { isHttpError } from '@ds/core/utils/http'
import type { AnyError } from '../../error'
import { isOptionalResource } from './optional'
import type { ResourceMap, ResourceValue } from './types'

// The two resource tiers. They share the same loading machinery but differ on
// what a `404` means (see `resolveTier`).
export type Tier = 'primary' | 'secondary'

// The aggregated state of a whole tier — what a stage renders this pass.
export type TierOutcome =
  | { kind: 'ready'; data: Record<string, unknown> }
  | { kind: 'loading' }
  | { kind: 'notFound' }
  | { kind: 'error'; error: AnyError }

// Not-found is determined purely by the HTTP status code — a missing entity is
// expected to return `404`, never `200` with a null body (the latter is a valid
// loaded value). This is the contract the required-non-null guarantee rests on.
const isNotFoundError = (error: unknown): boolean =>
  isHttpError(error) && error.status === 404

type EntryOutcome =
  | { kind: 'ready'; data: unknown }
  | { kind: 'loading' }
  | { kind: 'absent' }
  | { kind: 'error'; error: AnyError }

// Resolve one resource from its query state. The rule, status-code first:
//   - errored   → error (always; `optional` never excuses a real failure)
//   - succeeded → ready with data (any `data`, incl. `[]` / `null`, is loaded)
//   - pending + fetching/paused → loading
//   - pending + idle (never fired) → optional: absent (`undefined`);
//                                    required: a misconfiguration (dev-warned)
const resolveEntry = (value: ResourceValue, key: string, tier: Tier): EntryOutcome => {
  const query: UseQueryResult<unknown, unknown> = isOptionalResource(value) ? value.query : value

  if (query.status === 'error') return { kind: 'error', error: query.error as AnyError }
  if (query.status === 'success') return { kind: 'ready', data: query.data }

  // status === 'pending'
  if (query.fetchStatus === 'idle') {
    if (isOptionalResource(value)) return { kind: 'absent' }
    // A required resource whose query never fired. In the staged model a
    // required key is always a real value by the time its tier mounts, so this
    // signals a miswired hook (e.g. an internal `enabled` that stays false).
    // Keep showing the loading view rather than hanging silently, and warn.
    console.warn(
      `PageContainer: required ${tier} resource "${key}" has an idle (never-fired) query. ` +
        `Mark it optional() if its dependency can be absent, or ensure its key is provided.`,
    )
    return { kind: 'loading' }
  }

  return { kind: 'loading' }
}

// Aggregate a tier into a single outcome. Errors win over loading (a definitive
// failure shows immediately even if a sibling is still in flight); loading wins
// over ready (every required resource must be present before the gate opens).
//
// Tier-specific 404 routing:
//   - primary:   a 404 (with no more severe error present) → `notFound`;
//                any non-404 error → `error`.
//   - secondary: any error, *including* 404 → `error`.
// The overloads encode that the secondary tier never yields `notFound`.
export function resolveTier(map: ResourceMap, tier: 'primary'): TierOutcome
export function resolveTier(
  map: ResourceMap,
  tier: 'secondary',
): Exclude<TierOutcome, { kind: 'notFound' }>
export function resolveTier(map: ResourceMap, tier: Tier): TierOutcome {
  const errors: AnyError[] = []
  let loading = false
  const data: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(map)) {
    const outcome = resolveEntry(value, key, tier)
    switch (outcome.kind) {
      case 'error':
        errors.push(outcome.error)
        break
      case 'loading':
        loading = true
        break
      case 'absent':
        data[key] = undefined
        break
      case 'ready':
        data[key] = outcome.data
        break
    }
  }

  if (errors.length > 0) {
    if (tier === 'primary') {
      const severe = errors.find((error) => !isNotFoundError(error))
      return severe ? { kind: 'error', error: severe } : { kind: 'notFound' }
    }
    return { kind: 'error', error: errors[0] }
  }

  if (loading) return { kind: 'loading' }
  return { kind: 'ready', data }
}
