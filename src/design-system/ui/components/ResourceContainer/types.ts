import type { UseQueryResult } from '@tanstack/react-query'
import type { InferSubmit, Schema } from '@ds/core/yup'
import type { ReactNode } from 'react'
import type { ErrorOverrides } from '../../error'
import type { CanQuery } from '../../user/useCan'
import type { OptionalResource } from './optional'

// A single resource a container loads: a raw TanStack `UseQueryResult`, or one
// wrapped in `optional(...)` to mark "never-fired is fine — resolve to
// `undefined` instead of blocking or erroring". Used as the element constraint;
// the actual per-key data type flows through inference into `DataOf`, so it is
// never collapsed to the `unknown` written here.
export type ResourceValue = UseQueryResult<unknown, unknown> | OptionalResource<unknown>

// A named bag of resources, the return shape of a `usePrimary` / `useSecondary`
// factory. Keys become the property names handed to `children`.
export type ResourceMap = Record<string, ResourceValue>

// The loaded value a single resource resolves to once the gate opens: the
// query's `data` with `undefined` stripped (required → `T`), or `T | undefined`
// for an `optional(...)` resource.
type DataOf<V> =
  V extends OptionalResource<infer T>
    ? T | undefined
    : V extends { data: infer D }
      ? Exclude<D, undefined>
      : never

// Maps a resource bag to the fully-loaded, non-null values handed to children.
// This is the type guarantee the whole component exists to provide: inside
// `children`, a required resource is `T` (never `T | undefined`), so the subtree
// never optional-chains a page resource that is, by then, definitely present.
export type ResolvedResources<M extends ResourceMap> = {
  [K in keyof M]: DataOf<M[K]>
}

// The typed, validated params handed to `usePrimary`, derived from `params` and
// the optional `paramsSchema`:
//   - param list  + an object schema → `InferSubmit<schema>` (keys = the names)
//   - param list, no schema          → `{ [name]: string }`
//   - single param + a field schema  → `{ [name]: InferSubmit<schema> }`
//   - single param, no schema        → `{ [name]: string }`
export type ResolvedParams<P extends string | readonly string[], PSchema> =
  P extends readonly string[]
    ? PSchema extends Schema
      ? InferSubmit<PSchema>
      : Record<P[number], string>
    : P extends string
      ? PSchema extends Schema
        ? Record<P, InferSubmit<PSchema>>
        : Record<P, string>
      : never

export interface ResourceContainerProps<
  P extends string | readonly string[],
  PSchema,
  Primary extends ResourceMap,
  Secondary extends ResourceMap = Record<never, never>,
> {
  // The URL param name (single) or names (list) required to identify the
  // resource. Read via `useParams`; any missing param → `NotFound`. Their
  // values are narrowed from `string | undefined` to `string` (or the
  // `paramsSchema` output) before reaching `usePrimary`.
  params: P
  // Optional yup validation/transform for the params. A *field* schema for a
  // single param (`yup.number().integer()`), or an *object* schema keyed by the
  // names for a list (`yup.object({ id: yup.string().uuid() })`). A failed
  // cast/validation is treated like a missing param → `NotFound`. Its inferred
  // output re-types what `usePrimary` receives.
  paramsSchema?: PSchema
  // Stage 1 — the param-keyed root resource(s). Called inside the container, so
  // its query hooks run at mount with the validated params. A primary `404`
  // surfaces as `NotFound` (a bad/stale URL is the user's to fix); any other
  // primary error surfaces through `errorOverrides` / the app registry.
  usePrimary: (params: ResolvedParams<P, PSchema>) => Primary
  // Stage 2 (optional) — resources derived from the loaded primary. It mounts
  // only after the primary has resolved, so its query keys are real, non-null
  // values (`merchant.id`) — no page-level `enabled` plumbing. Any secondary
  // error, *including 404*, surfaces through `errorOverrides` / the app registry: a resource that
  // should exist for a valid parent but doesn't is a data-integrity fault, not
  // the user's.
  useSecondary?: (primary: ResolvedResources<Primary>) => Secondary
  // Rendered only once every required resource is loaded. Receives the merged,
  // fully-typed resources — required ones non-null, `optional(...)` ones
  // `T | undefined` — plus the validated params (so a caller can build a link
  // from a param without re-reading `useParams`). This render prop is the single
  // boundary the non-null guarantee flows through; pass the resources down to
  // children as props.
  children: (
    resources: ResolvedResources<Primary> & ResolvedResources<Secondary>,
    params: ResolvedParams<P, PSchema>,
  ) => ReactNode
  // The access tier — evaluated after all resources resolve, against them. Denied
  // → redirect to `accessRedirect` (default `/`). Its resource type must be a subset
  // of what the container resolves (contravariance enforces it).
  can?: CanQuery<ResolvedResources<Primary> & ResolvedResources<Secondary>>
  // Where a `can` denial redirects. A path; defaults to home (`/`).
  accessRedirect?: string
  // Shown when a required param is missing/invalid or a primary resource 404s.
  // Default: the built-in `NotFound`.
  notFound?: ReactNode
  // Shown while any required resource is still loading. Default: a centered
  // spinner.
  loadingContent?: ReactNode | (() => ReactNode)
  // Per-call error overrides for a non-404 primary error or any secondary error
  // — a partial map by `ErrorKind`; unlisted kinds fall through to the registry.
  errorOverrides?: ErrorOverrides
}
