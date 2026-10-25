import { useContext, useEffect, useRef, useState } from 'react'
import { DialogBoundaryContext } from './dialogBoundary'
import { PageActionContext } from './pageActionContext'

export interface PageActionsState {
  /** Portal the action row into `node` when true; otherwise render it inline. */
  pinned: boolean
  /** The footer portal target — non-null whenever `pinned` is true. */
  node: HTMLElement | null
}

/**
 * Resolves whether an action row should pin to the dashboard page-action footer.
 * It pins only under a `PageActionRegion` (the dashboard shell) and never inside a
 * dialog, and claims the single footer slot while mounted.
 *
 * Two callers: `PageActions` and `FormContainer`'s `pageActions` flag. The hook
 * answers *where* the row goes; each caller owns *what* goes in it.
 *
 * When pinning is asked for but can't apply it emits a one-time dev diagnostic so
 * the caller isn't left with a silent no-op: an **error** inside a dialog (an
 * anti-pattern — the dialog pins its own footer), a **warning** with no dashboard
 * shell (it simply needs a `DashboardLayout`). Either way the row renders inline.
 */
export const usePageActions = (pageActions: boolean): PageActionsState => {
  const inDialog = useContext(DialogBoundaryContext)
  const slot = useContext(PageActionContext) // null when there's no PageActionRegion ancestor
  const hasRegion = slot !== null
  const canPin = pageActions && !inDialog && hasRegion

  // Stable across node changes (useCallback([]) in the region), so the claim effect
  // below runs once per mount rather than churning when the footer node attaches.
  const claim = slot?.claim
  const release = slot?.release

  // One-time diagnostic when pinning is asked for but deactivated.
  const warned = useRef(false)
  useEffect(() => {
    if (!pageActions || warned.current) return
    if (inDialog) {
      warned.current = true
      console.error(
        'Page actions are ignored inside a dialog — the dialog pins its own footer, and ' +
          'a form in one should be a `useFormDialog`.',
      )
    } else if (!hasRegion) {
      warned.current = true
      console.warn(
        'Page actions need a DashboardLayout (PageActionRegion) ancestor to pin the ' +
          'action row; rendering it inline instead.',
      )
    }
  }, [pageActions, inDialog, hasRegion])

  // Claim the single slot while pinned; release it on unmount.
  const [claimed, setClaimed] = useState(false)
  useEffect(() => {
    if (!canPin || !claim || !release) return
    const granted = claim()
    setClaimed(granted)
    return () => {
      if (granted) release()
      setClaimed(false)
    }
  }, [canPin, claim, release])

  return { pinned: canPin && claimed && slot?.node != null, node: slot?.node ?? null }
}
