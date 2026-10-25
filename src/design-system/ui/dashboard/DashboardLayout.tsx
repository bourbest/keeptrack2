import { Box, Stack } from '@mui/material'
import { type ReactNode, useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { LocationHistoryTracker } from '../navigation'
import DashboardAppBar from './DashboardAppBar'
import DashboardSidebar from './DashboardSidebar'
import PageActionRegion from './PageActionRegion'
import type { ProfileMenuProps } from './ProfileMenu'
import { SidebarProvider, type SidebarMode } from './SidebarContext'
import type { NavSection } from './types'

interface DashboardLayoutBaseProps {
  /** Brand element at the AppBar's left. */
  logo: ReactNode
  /** Profile menu: built-in Profile item (`onProfileAction`) + app `menuItems`. */
  onProfile?: ProfileMenuProps
  /** Optional free-form AppBar slot (rendered with a leading divider). */
  endSlot?: ReactNode
  /** Page content. Default: <Outlet /> (layout-route usage). */
  children?: ReactNode
}

/** With a nav surface — `permanent` (default) or `drawer`. See {@link SidebarMode}. */
interface WithSidebarProps extends DashboardLayoutBaseProps {
  sidebar?: Exclude<SidebarMode, 'disabled'>
  /** Sidebar navigation, grouped into sections (top-level items; icons required). */
  nav: NavSection[]
  /** App title shown in the sidebar footer (i18n reference). */
  appTitle: string
  /** Version string shown in the sidebar footer. */
  version: string
}

/**
 * Without a nav surface: the content area owns the whole viewport below the app
 * bar. The sidebar-only props are rejected rather than silently ignored.
 */
interface WithoutSidebarProps extends DashboardLayoutBaseProps {
  sidebar: 'disabled'
  nav?: never
  appTitle?: never
  version?: never
}

export type DashboardLayoutProps = WithSidebarProps | WithoutSidebarProps

/**
 * The dashboard composition root: a nav sidebar + a fixed-height app bar (with
 * the burger) + a scrollable content area. How the nav presents is the `sidebar`
 * mode, owned by SidebarProvider:
 *
 * - `permanent` (default) — docked from `md` up, an overlay drawer below it.
 * - `drawer` — an overlay drawer at every width, so the content is always
 *   full-bleed. For wide, data-dense apps (large grids, calendars) that can't
 *   spare the docked panel.
 * - `disabled` — no nav and no burger at all.
 *
 * The app bar starts at the sidebar's edge and its bottom border aligns with the
 * sidebar header.
 */
const DashboardLayout = (props: DashboardLayoutProps) => {
  const { logo, onProfile, endSlot, children } = props
  const sidebar = props.sidebar ?? 'permanent'
  const mainRef = useRef<HTMLDivElement>(null)
  const { pathname, hash } = useLocation()

  // Reset the content scroller to the top on navigation, so a new page opens at
  // its start rather than at the previous page's scroll position. Keyed on
  // pathname only — search-only changes (list filters/pagination use `replace`)
  // keep the current scroll. Skipped when a #hash is present so anchor scrolling
  // is left intact.
  useEffect(() => {
    if (hash) return
    mainRef.current?.scrollTo({ top: 0 })
  }, [pathname, hash])

  return (
    <SidebarProvider mode={sidebar}>
      <LocationHistoryTracker />
      <Stack direction="row" style={{ height: '100vh' }}>
        {props.sidebar !== 'disabled' && (
          <DashboardSidebar nav={props.nav} appTitle={props.appTitle} version={props.version} />
        )}
        <Stack sx={{ flex: 1, minWidth: 0 }}>
          <DashboardAppBar logo={logo} onProfile={onProfile} endSlot={endSlot} />
          <PageActionRegion>
            {/* Structural scroller only — the content padding (gutters + top/bottom
                spacing) is owned by PageContainer, which every page wraps.
                `scrollbar-gutter: stable` reserves the scrollbar's space at all
                times, so content width never shifts when the vertical scrollbar
                appears/disappears (notably a classic Windows scrollbar as content
                grows past the fold) — no layout jump, no reflow of sized children. */}
            <Box component="main" ref={mainRef} sx={{ flex: 1, overflow: 'auto', scrollbarGutter: 'stable' }}>
              {children ?? <Outlet />}
            </Box>
          </PageActionRegion>
        </Stack>
      </Stack>
    </SidebarProvider>
  )
}

export default DashboardLayout
