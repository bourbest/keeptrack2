import { useMediaQuery } from '@mui/material'
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useSidebarState } from './useSidebarState'

/**
 * How the dashboard nav presents itself:
 *
 * - `permanent` (default) — docked mini-variant drawer (full panel ↔ icon rail)
 *   from `md` up, an overlay drawer below it. The responsive behavior every
 *   dashboard app wants.
 * - `drawer` — an overlay drawer at every width, opened by the app bar's burger.
 *   The content area is full-bleed at all times: the choice for a wide,
 *   data-dense app (large grids, calendars) that can't spare 260px of chrome.
 * - `disabled` — no nav surface and no burger at all. The content area owns the
 *   whole viewport below the app bar.
 */
export type SidebarMode = 'permanent' | 'drawer' | 'disabled'

export interface SidebarContextValue {
  /** The configured presentation mode. */
  mode: SidebarMode
  /**
   * True when the nav currently presents as an overlay drawer — always in
   * `drawer` mode, below `md` in `permanent` mode, never when `disabled`. Drives
   * both the drawer variant and whether a burger renders.
   */
  overlay: boolean
  /** Overlay drawer open state (meaningless while docked). */
  drawerOpen: boolean
  openDrawer: () => void
  closeDrawer: () => void
  toggleDrawer: () => void
  /** Rail expanded vs collapsed (tablet/desktop). */
  railOpen: boolean
  toggleRail: () => void
  /** Force the rail open (e.g. clicking a collapsed icon to reveal its subtree). */
  openRail: () => void
  /**
   * Key of a nav branch that should expand when the rail opens — set by a rail
   * icon click so its subtree opens too. The matching branch expands then clears it.
   */
  pendingExpandKey: string | null
  requestExpand: (key: string | null) => void
}

const SidebarContext = createContext<SidebarContextValue | null>(null)

export interface SidebarProviderProps {
  /** Presentation mode. Default `permanent`. See {@link SidebarMode}. */
  mode?: SidebarMode
  /** Initial rail state on first ever render (persisted thereafter). */
  defaultOpen?: boolean
  children: ReactNode
}

/**
 * Owns the sidebar's presentation + open state so the sidebar, its trigger, and
 * the layout share one source of truth. Required by DashboardSidebar; lets a
 * sidebar be responsive (burger ↔ drawer) even without an app bar. Safe to mount
 * in `disabled` mode — the trigger and the sidebar both render nothing.
 */
export const SidebarProvider = ({ mode = 'permanent', defaultOpen, children }: SidebarProviderProps) => {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down('md'))
  const isDesktop = useMediaQuery((theme) => theme.breakpoints.up('lg'))
  const { open: railOpen, toggle: toggleRail, openRail } = useSidebarState(defaultOpen ?? isDesktop)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [pendingExpandKey, setPendingExpandKey] = useState<string | null>(null)

  // `drawer` is an overlay at every width; `permanent` docks from md up.
  const overlay = mode === 'drawer' || (mode === 'permanent' && isMobile)

  const value = useMemo<SidebarContextValue>(
    () => ({
      mode,
      overlay,
      drawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      toggleDrawer: () => setDrawerOpen((o) => !o),
      railOpen,
      toggleRail,
      openRail,
      pendingExpandKey,
      requestExpand: setPendingExpandKey,
    }),
    [mode, overlay, drawerOpen, railOpen, toggleRail, openRail, pendingExpandKey],
  )

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>
}

/** Sidebar state. Throws outside a SidebarProvider. */
export const useSidebar = (): SidebarContextValue => {
  const ctx = useContext(SidebarContext)
  if (!ctx) throw new Error('useSidebar must be used within a SidebarProvider')
  return ctx
}
