import { definePreference, usePreference } from '@ds/core/storage'
import { useCallback } from 'react'

const sidebarOpen = definePreference<boolean>({ key: 'dashboard:sidebar-open', scope: 'device' })

/**
 * Sidebar open/collapsed state, persisted so the choice survives reloads.
 * `defaultOpen` seeds the first-ever render; afterwards the stored value wins.
 *
 * Device-scoped, so logout leaves it alone: whether the nav is a rail or expanded is
 * a habit of this browser, not something about the person who was signed in.
 */
export const useSidebarState = (defaultOpen = true) => {
  const [stored, setOpen] = usePreference(sidebarOpen)
  const open = stored ?? defaultOpen

  const toggle = useCallback(() => setOpen(!open), [open, setOpen])

  /** Force the rail open (used when a rail icon is clicked to reveal its subtree). */
  const openRail = useCallback(() => setOpen(true), [setOpen])

  return { open, toggle, openRail }
}
