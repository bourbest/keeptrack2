import { useContext, useEffect } from 'react'
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom'
import { useConfirmDiscardDialog } from '../../dialog/useConfirmDialog'

// Warn before the browser tears the page down — a tab close, a refresh, or
// navigating to an external URL — while there are uncommitted changes. The
// prompt text is browser-controlled and can't be customized; setting
// `returnValue` (and calling `preventDefault`) is what triggers it.
const useBeforeUnloadGuard = (active: boolean): void => {
  useEffect(() => {
    if (!active) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      // Deprecated but still required for the prompt to appear in some browsers
      // (older Chrome/Edge); `preventDefault` alone isn't universally honored.
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [active])
}

// In-app (react-router) guard: block a route change to a different path while
// there are uncommitted changes and prompt to discard — the same styled
// confirmation MultiFormTabs uses. Confirming lets the navigation through;
// cancelling keeps the user on the form. Mounted only when a data router is in
// the tree (see UnsavedChangesGuard), because `useBlocker` throws without one.
const RouterDiscardGuard = ({ active }: { active: boolean }) => {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => active && currentLocation.pathname !== nextLocation.pathname,
  )
  const discard = useConfirmDiscardDialog()

  useEffect(() => {
    // Narrowed to the blocked variant below, so proceed/reset are defined.
    if (blocker.state !== 'blocked') return
    void discard.open().then((ok) => (ok ? blocker.proceed() : blocker.reset()))
    // React only to *entering* the blocked state — re-running on other renders
    // would reopen the prompt while it's already up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocker.state])

  return null
}

export interface UnsavedChangesGuardProps {
  /** Arms both guards while there are changes that aren't committed yet. */
  active: boolean
}

/**
 * Guards against losing uncommitted changes on the way out: a native
 * `beforeunload` prompt for browser-level exits (tab close / refresh / external
 * navigation), plus a react-router blocker with a styled discard confirmation for
 * in-app route changes. Renders nothing.
 *
 * `FormContainer` mounts it for its own dirty state; mount it directly for work a
 * form doesn't hold — pending edits in a table, a staged batch, anything committed
 * by an explicit Save.
 *
 * The router half is wired only when a data router is present, so this is safe in
 * apps that don't use one — the browser guard still applies, and
 * `useConfirmDiscardDialog` (hence a `DialogProvider`) is only required once the
 * router half mounts.
 */
const UnsavedChangesGuard = ({ active }: UnsavedChangesGuardProps) => {
  useBeforeUnloadGuard(active)
  // Router presence is stable for the app's lifetime, so conditionally mounting
  // the router half below never trips the rules of hooks.
  const hasDataRouter = useContext(UNSAFE_DataRouterContext) != null
  return hasDataRouter ? <RouterDiscardGuard active={active} /> : null
}

export default UnsavedChangesGuard
