import { type ReactNode } from 'react'
import { useAccessGranted, type AccessProps, type CanQuery, type Resources } from './useCan'

/** Generic over the rule's `TResources`: `resources` is required iff the rule declares them. */
export type CanProps<TResources extends Resources = Record<never, never>> = AccessProps<TResources> & {
  /** Rendered when denied. Default: nothing. */
  fallback?: ReactNode
  /** The content shown when allowed. */
  children: ReactNode
}

/**
 * A content guard for inline UI — a button, menu item, or section. Conditions AND
 * together; allowed → `children`, denied → `fallback` (default nothing). Unlike
 * `Guard` it never redirects or renders a 403 surface, so wrapping a button that
 * the user can't use simply omits it. Throws outside `UserProvider` /
 * `FeatureSwitchProvider`.
 */
const Can = <TResources extends Resources = Record<never, never>,>(props: CanProps<TResources>) => {
  const { permission, flag, rule, fallback, children } = props
  const resources = (props as { resources?: TResources }).resources
  const query = { permission, flag, rule } as CanQuery<TResources>

  if (useAccessGranted(query, resources, 'Can')) return <>{children}</>
  return <>{fallback ?? null}</>
}

export default Can
