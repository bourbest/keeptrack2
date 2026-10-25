// Internal data-loading engine for `PageContainer`'s resource mode. NOT part of
// the public `@ds/ui` surface — only `optional` and the resolved-resource types
// are re-exported publicly (see `components/index.ts`). `PageContainer` imports
// `ResourceGate` / `NotFound` directly from this folder.
export { default as ResourceGate } from './ResourceContainer'
export { optional, isOptionalResource, type OptionalResource } from './optional'
export {
  type ResourceContainerProps,
  type ResourceMap,
  type ResourceValue,
  type ResolvedResources,
  type ResolvedParams,
} from './types'
export { default as NotFound } from './NotFound'
