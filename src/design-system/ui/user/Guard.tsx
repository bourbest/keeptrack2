import { type ReactNode } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAccessGranted, type AccessProps, type CanQuery, type Resources } from './useCan'

/** Generic over the rule's `TResources`: `resources` is required iff the rule declares them. */
export type GuardProps<TResources extends Resources = Record<never, never>> = AccessProps<TResources> & {
  /** Rendered inline instead of redirecting — opt into a surface like `<Forbidden />`. Highest precedence. */
  fallback?: ReactNode
  /** Where an access denial redirects. A path; defaults to home (`/`). Beaten only by `fallback`. */
  accessRedirect?: string
  /** Default: `<Outlet />` — the layout-route usage. */
  children?: ReactNode
}

/**
 * A route guard. Conditions AND together; allowed → children (default `<Outlet />`
 * for layout-route usage). On denial it redirects to `accessRedirect` (default `/`),
 * or renders `fallback` when given. To gate inline content (a button, a section)
 * reach for `Can` instead — it renders nothing on denial rather than redirecting.
 * Throws outside `UserProvider` / `FeatureSwitchProvider`.
 */
const Guard = <TResources extends Resources = Record<never, never>,>(props: GuardProps<TResources>) => {
  const { permission, flag, rule, fallback, accessRedirect, children } = props
  const resources = (props as { resources?: TResources }).resources
  const query = { permission, flag, rule } as CanQuery<TResources>

  if (useAccessGranted(query, resources, 'Guard')) return <>{children ?? <Outlet />}</>
  if (fallback !== undefined) return <>{fallback}</>
  return <Navigate to={accessRedirect ?? '/'} replace />
}

export default Guard
