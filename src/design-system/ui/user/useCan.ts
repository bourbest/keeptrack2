import { useEffect } from 'react'
import { useAppUser } from './context'
import type { AppUser, PermissionName } from './types'
import { useFeatureSwitchContext } from '../feature-switch/context'
import type { FlagName, FeatureFlags } from '../feature-switch'

// `user` / `flags` are supplied ambiently and merged into every `RuleArg`, so a
// resource map may not reuse those keys — `Resources` blocks them at declaration.
type ReservedResourceKey = 'user' | 'flags'
/**
 * Constraint on a rule's resource map: any keys except the reserved `user` /
 * `flags`. The `Record<string, unknown>` half keeps it from being an all-optional
 * "weak type" (which would reject maps that share no keys with it).
 */
export type Resources = Record<string, unknown> & Partial<Record<ReservedResourceKey, never>>

// A plain intersection (no conditional) keeps `TResources` contravariant, so a
// no-resource / subset rule stays assignable where more resources are resolved.
// Unconstrained here (the `Resources` bound is applied at the authoring points —
// `can` / `useCan` / `Guard`) so a container gating on a `user`-keyed resource map
// doesn't hard-error on the `CanQuery` type itself.
/** Ambient `user` / `flags` merged with the caller-resolved `resources`, passed to `rule`. */
export type RuleArg<TResources = Record<never, never>> = {
  user: AppUser
  flags: FeatureFlags
} & TResources

/** A permission / flag / rule access query — shared by `useCan` and `Guard`. */
export interface CanQuery<TResources = Record<never, never>> {
  /** Permission(s) on `user.rights` that must all be `true`. */
  // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents -- PermissionName is `never` until the app augments AppUserRights
  permission?: PermissionName | readonly PermissionName[]
  /** Feature flag(s) that must all be `true`. */
  // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents -- FlagName is `never` until the app augments FeatureFlags
  flag?: FlagName | readonly FlagName[]
  /** Escape hatch, ANDed with `permission` / `flag`. Reads a `RuleArg`: `({ merchant }) => …`. */
  rule?: (arg: RuleArg<TResources>) => boolean
}

/**
 * The shared prop shape of `Guard` / `Can`: an access query plus the `resources`
 * it needs — present (and required) exactly when the rule declares them, absent
 * otherwise. Spread an `access.ts` entry into either component.
 */
export type AccessProps<TResources extends Resources = Record<never, never>> = CanQuery<TResources> &
  (keyof TResources extends never ? { resources?: never } : { resources: TResources })

/** Identity helper that pins a rule's resource type onto the entry (a `satisfies` would erase it). */
export const can = <TResources extends Resources = Record<never, never>>(
  query: CanQuery<TResources>,
): CanQuery<TResources> => query

const toArray = <T>(value: T | readonly T[] | undefined): readonly T[] =>
  value == null ? [] : Array.isArray(value) ? (value as readonly T[]) : [value as T]

/** Whether access is granted: every permission / flag passes and the rule (if any) returns true. */
export function evaluateAccess<TResources = Record<never, never>>(
  query: CanQuery<TResources>,
  user: AppUser,
  flags: FeatureFlags,
  resources?: TResources,
): boolean {
  const rights = user.rights as Record<string, boolean | undefined>
  const flagMap = flags as Record<string, boolean | undefined>
  const arg = { user, flags, ...(resources as object | undefined) } as RuleArg<TResources>
  return (
    toArray(query.flag).every((f) => flagMap[f]) &&
    toArray(query.permission).every((p) => rights[p]) &&
    (query.rule ? query.rule(arg) : true)
  )
}

/** True when a query specifies no condition at all (a misconfiguration for `Guard`). */
export const hasNoConditions = <TResources = Record<never, never>>(
  query: CanQuery<TResources>,
): boolean => query.permission == null && query.flag == null && query.rule == null

/** Makes `resources` required exactly when the rule declares them (empty map = none). */
export type ResourceArgs<TResources> = keyof TResources extends never ? [] : [resources: TResources]

/**
 * `Guard`'s check as a boolean, for menus / buttons / conditional UI — the same
 * anti-drift source. A pure predicate over `user` / `flags` (from their providers)
 * and already-resolved `resources`; never fetches or renders loading / error.
 * Throws outside `UserProvider` / `FeatureSwitchProvider`.
 */
export function useCan<TResources extends Resources = Record<never, never>>(
  query: CanQuery<TResources>,
  ...args: ResourceArgs<TResources>
): boolean {
  const user = useAppUser()
  const { flags } = useFeatureSwitchContext()
  return evaluateAccess(query, user, flags, args[0])
}

/**
 * Shared decision for the `Guard` / `Can` components: reads `user` / `flags` from
 * their providers, warns in dev when the query has no condition (it then allows
 * everything), and returns whether access is granted. `label` names the caller in
 * that warning. Throws outside `UserProvider` / `FeatureSwitchProvider`.
 */
export function useAccessGranted<TResources extends Resources = Record<never, never>>(
  query: CanQuery<TResources>,
  resources: TResources | undefined,
  label: string,
): boolean {
  const user = useAppUser()
  const { flags } = useFeatureSwitchContext()
  const noConditions = hasNoConditions(query)
  useEffect(() => {
    if (noConditions) {
      console.warn(`<${label}> was rendered without a permission, flag, or rule — it allows everything.`)
    }
  }, [noConditions, label])
  return noConditions || evaluateAccess(query, user, flags, resources)
}
