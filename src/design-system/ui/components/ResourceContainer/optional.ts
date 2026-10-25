import type { UseQueryResult } from '@tanstack/react-query'

// A resource marked as *optional* for a `PageContainer` resource page: its query may never
// fire — typically because the key it depends on is nullish (e.g. a merchant
// with no `parentId`). When the query is idle/never-fired, the gate resolves it
// to `undefined` instead of blocking forever or treating it as an error.
//
// IMPORTANT: `optional` only excuses the *never-fired* case. A query that DID
// fire and returned an error is always surfaced as an error — `optional` never
// swallows a real failure (see `resolve.ts`).
export interface OptionalResource<TData = unknown> {
  readonly __optional: true
  readonly query: UseQueryResult<TData>
}

// Mark a `UseQueryResult` as optional. The wrapped query's data resolves to
// `TData | undefined` in `children` (vs. the non-null `TData` of a required
// resource).
//
// @example
//   useSecondary={({ merchant }) => ({
//     // parentId may legitimately be absent → never-fired → undefined
//     parentMerchant: optional(useMerchantQuery(merchant.parentId)),
//   })}
export const optional = <TData,>(query: UseQueryResult<TData>): OptionalResource<TData> => ({
  __optional: true,
  query,
})

export const isOptionalResource = (value: unknown): value is OptionalResource =>
  typeof value === 'object' && value !== null && (value as OptionalResource).__optional === true
