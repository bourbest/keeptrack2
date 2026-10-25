import {
  Badge,
  Box,
  Collapse,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Toolbar,
  Tooltip,
} from '@mui/material'
import { styled, type CSSObject, type Theme } from '@mui/material/styles'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Fragment, useEffect } from 'react'
import Icon from '../components/Icon'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { useCollapse } from '../collapse'
import { Caption, FieldLabel, FieldSectionTitle, NavSectionTitle } from '../typography'
import { APPBAR_HEIGHT, FOOTER_HEIGHT } from './constants'
import { useSidebar } from './SidebarContext'
import type { NavItem, NavSection, RootNavItem } from './types'

export interface DashboardSidebarProps {
  /** Sectioned top-level nav (icons required — the collapsed rail renders them). */
  nav: NavSection[]
  /** App title shown in the footer (i18n reference, e.g. `{ key: 'appTitle' }`). */
  appTitle: string
  /** Version string shown in the footer (e.g. '2.0.1'). */
  version: string
}

const WIDTH_OPEN = 260
const WIDTH_RAIL = 64

// Mini-variant drawer: the docked surface animates its width between the open
// panel and the icon rail (per MUI's mini-variant pattern). The paper carries
// the look (background + docked border come from the Drawer's own Paper).
const openedMixin = (theme: Theme): CSSObject => ({
  width: WIDTH_OPEN,
  overflowX: 'hidden',
  transition: theme.transitions.create('width', { duration: theme.transitions.duration.standard }),
})

const closedMixin = (theme: Theme): CSSObject => ({
  width: WIDTH_RAIL,
  overflowX: 'hidden',
  transition: theme.transitions.create('width', { duration: theme.transitions.duration.standard }),
})

const MiniDrawer = styled(Drawer, { shouldForwardProp: (prop) => prop !== 'open' })<{ open: boolean }>(
  ({ theme, open }) => ({
    width: open ? WIDTH_OPEN : WIDTH_RAIL,
    flexShrink: 0,
    whiteSpace: 'nowrap',
    boxSizing: 'border-box',
    ...(open ? openedMixin(theme) : closedMixin(theme)),
    '& .MuiDrawer-paper': {
      ...(open ? openedMixin(theme) : closedMixin(theme)),
      display: 'flex',
      flexDirection: 'column',
    },
  }),
)

// A Badge that flows inline at a row's end instead of floating in a corner: drop
// the corner anchoring (absolute position + translate) so the pill sits in normal
// flow, like a trailing icon. Local on purpose — the global Badge default must
// stay corner-anchored (the rail dot relies on it). The `invisible` state keeps
// its `scale(0)` so MUI's show/hide zoom transition still works (we only cancel
// the corner *translate*, not the scale).
const InlineBadge = styled(Badge)({
  '& .MuiBadge-badge': {
    position: 'static',
    transform: 'none',
    '&.MuiBadge-invisible': { transform: 'scale(0)' },
  },
})

/** Whether this item should currently show a badge (a non-zero count on a leaf).
 *  Drives the `invisible` prop rather than conditional mounting, so an async count
 *  zooms in via MUI's transition instead of popping in. */
const hasBadge = (item: NavItem) => item.badge != null && item.badge !== 0 && !item.children?.length

const matchesPath = (to: string, pathname: string, end = false) =>
  pathname === to || (!end && pathname.startsWith(`${to}/`))

const containsActive = (item: NavItem, pathname: string): boolean =>
  (item.to ? matchesPath(item.to, pathname, item.end) : false) ||
  (item.children?.some((c) => containsActive(c, pathname)) ?? false)

interface NavNodeProps {
  item: NavItem
  depth: number
  onNavigate?: () => void
}

/** The leading icon for a nav row, if the item declares one. */
const NavRowIcon = ({ item }: { item: NavItem }) =>
  item.icon ? (
    <ListItemIcon sx={{ minWidth: 0, mr: 2 }}>
      <Icon icon={item.icon} />
    </ListItemIcon>
  ) : null

/** A leaf row's count as a trailing "end ornament" — a soft pill at the row's
 *  right edge. A standalone `Badge` rendered inline (static, not corner-anchored)
 *  so it flows at the row end; its built-in `max` caps a large count at "99+".
 *  Never on a branch row (its expand chevron already owns that end). */
const NavTrailingBadge = ({ item }: { item: NavItem }) =>
  // A branch row's chevron owns the end — never a badge there. For a leaf the
  // badge is always mounted and toggled via `invisible`, so an async count
  // zooms in cleanly.
  item.children?.length ? null : (
    <InlineBadge color="error" badgeContent={item.badge} invisible={!hasBadge(item)} sx={{ ml: 1 }} />
  )

/** The collapsed-rail icon for a root. The rail is icon-only, so a leaf's count
 *  becomes a presence `dot` over the icon (the actual number lives on the open
 *  row's trailing pill) rather than a cramped number badge. */
const RailIcon = ({ item }: { item: RootNavItem }) => (
  // Always wrap the icon; the dot toggles via `invisible` so an async count zooms
  // in over the icon instead of popping in.
  <Badge color="error" variant="dot" overlap="circular" invisible={!hasBadge(item)}>
    <Icon icon={item.icon} />
  </Badge>
)

/** A leaf row: navigates, no disclosure state (so no `useCollapse`). */
const NavNodeChild = ({ item, depth, onNavigate }: NavNodeProps) => {
  const { pathname } = useLocation()
  return (
    <ListItemButton
      {...(item.to ? { href: item.to } : {})}
      selected={item.to ? matchesPath(item.to, pathname, item.end) : false}
      onClick={() => {
        item.onClick?.()
        onNavigate?.()
      }}
      sx={{ mx: 1, mb: 0.5, py: 1, borderRadius: 1, pl: 2 + depth * 2 }}
    >
      <NavRowIcon item={item} />
      {/* noWrap so a long label ellipsis-truncates instead of forcing the docked
          drawer to scroll horizontally (ListItemText already sets min-width: 0). */}
      <ListItemText primary={item.label} slotProps={{ primary: { noWrap: true } }} />
      <NavTrailingBadge item={item} />
    </ListItemButton>
  )
}

/** A branch row: owns the expand/collapse disclosure for its subtree. */
const NavNodeParent = ({ item, depth, onNavigate }: NavNodeProps) => {
  const { t } = useTranslation('global')
  const { pathname } = useLocation()
  const { pendingExpandKey, requestExpand } = useSidebar()
  const isActive = containsActive(item, pathname)
  const nodeKey = item.to ?? item.label
  const { expanded, expand, toggle, icon, triggerProps, regionProps } = useCollapse({
    defaultExpanded: isActive,
  })

  // `defaultExpanded` only seeds the first render. On later navigations (e.g. via
  // global search) the node is already mounted, so re-open the subtree whenever the
  // active route falls inside it — without collapsing branches the user opened.
  useEffect(() => {
    if (isActive) expand()
  }, [isActive, expand])

  // Clicking this branch's icon in the collapsed rail opens the rail AND flags it
  // to expand (so its subtree is revealed, not just the panel). Expand then clear.
  useEffect(() => {
    if (pendingExpandKey === nodeKey) {
      expand()
      requestExpand(null)
    }
  }, [pendingExpandKey, nodeKey, expand, requestExpand])

  // A branch with a `to` is also a link: the row navigates (and expands) while
  // the chevron IconButton independently toggles. A branch without `to` makes
  // the whole row the disclosure toggle (the chevron is just the indicator).
  const isLink = !!item.to
  return (
    <>
      <ListItemButton
        {...(isLink
          ? {
              href: item.to,
              onClick: () => {
                expand()
                onNavigate?.()
              },
            }
          : triggerProps)}
        selected={isLink ? matchesPath(item.to!, pathname, item.end) : false}
        sx={{ mx: 1, mb: 0.5, py: 1, borderRadius: 1, pl: 2 + depth * 2 }}
      >
        <NavRowIcon item={item} />
        <ListItemText primary={item.label} slotProps={{ primary: { noWrap: true } }} />
        {isLink ? (
          <IconButton
            {...triggerProps}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              toggle()
            }}
            size="small"
            edge="end"
            aria-label={expanded ? t('collapse') : t('expand')}
          >
            {icon}
          </IconButton>
        ) : (
          icon
        )}
      </ListItemButton>
      <Collapse {...regionProps} unmountOnExit>
        <List disablePadding>
          {item.children!.map((child) => (
            <NavNode key={child.to ?? child.label} item={child} depth={depth + 1} onNavigate={onNavigate} />
          ))}
        </List>
      </Collapse>
    </>
  )
}

/** One tree node (recursive): renders a branch or a leaf based on `children`. */
const NavNode = (props: NavNodeProps) =>
  props.item.children?.length ? <NavNodeParent {...props} /> : <NavNodeChild {...props} />

/**
 * One ROOT as an icon-only rail button (collapsed state). A link root navigates;
 * a group root (no `to`) opens the rail so its subtree becomes reachable; a root
 * that is both opens the rail AND navigates. Active (selected) when the root or
 * any descendant matches the current path.
 */
const RailRoot = ({ item, onNavigate }: { item: RootNavItem; onNavigate?: () => void }) => {
  const { pathname } = useLocation()
  const { openRail, requestExpand } = useSidebar()
  const onClick = () => {
    // The rail is collapsed here. A branch opens the rail AND flags its subtree to
    // expand (so the children are revealed, not just the panel). A link navigates
    // via the anchor; an action item runs its handler.
    if (item.children?.length) {
      requestExpand(item.to ?? item.label)
      openRail()
    }
    item.onClick?.()
    if (item.to || item.onClick) onNavigate?.()
  }
  return (
    <Tooltip title={item.label} placement="right">
      <ListItemButton
        {...(item.to ? { href: item.to } : {})}
        selected={containsActive(item, pathname)}
        onClick={onClick}
        sx={{ mx: 1, mb: 0.5, py: 1, borderRadius: 1, justifyContent: 'center' }}
      >
        <ListItemIcon sx={{ minWidth: 0, justifyContent: 'center' }}>
          <RailIcon item={item} />
        </ListItemIcon>
      </ListItemButton>
    </Tooltip>
  )
}

/** The sidebar surface (header / nav / footer), filling the Drawer paper.
 *  Shared by the docked mini-variant and the mobile overlay drawer. */
const SidebarInner = ({ nav, appTitle, version }: DashboardSidebarProps) => {
  const { t } = useTranslation('global')
  const { overlay, railOpen, toggleRail, closeDrawer } = useSidebar()
  // An overlay always shows the full panel (there is no rail to collapse into)
  // and closes itself once the user navigates.
  const open = overlay ? true : railOpen
  const onNavigate = overlay ? closeDrawer : undefined

  return (
    <Stack component="nav" sx={{ height: '100%' }} divider={<Divider flexItem />}>
      {/* Header: NAVIGATION + collapse arrow (rail) or close (mobile). Fixed
          height = APPBAR_HEIGHT so it aligns with the app bar's bottom border. */}
      <Toolbar
        disableGutters
        sx={{
          minHeight: APPBAR_HEIGHT,
          height: APPBAR_HEIGHT,
          px: 1,
          justifyContent: open ? 'space-between' : 'center',
        }}
      >
        {open && (
          <FieldSectionTitle sx={{ pl: 1 }}>{t('navigation')}</FieldSectionTitle>
        )}
        {overlay ? (
          <IconButton onClick={closeDrawer} size="small" aria-label={t('closeNavigation')}>
            <Icon icon={X} />
          </IconButton>
        ) : (
          <IconButton onClick={toggleRail} size="small" aria-label={t('toggleNavigation')}>
            {railOpen ? <Icon icon={ChevronLeft} /> : <Icon icon={ChevronRight} />}
          </IconButton>
        )}
      </Toolbar>

      {/* Content: sectioned nav tree (open) or flattened icon rail (collapsed).
          Each section is an overline title (open only) over its items — no
          dividers; the title does the grouping. The rail shows just the icons. */}
      <Box sx={{ flex: 1, overflowY: 'auto', pt: 2 }}>
        {nav.map((section, i) => (
          <Fragment key={section.title ?? `section-${i}`}>
            {open && section.title && (
              <NavSectionTitle sx={{ display: 'block', px: 2, pt: 1.5, pb: 0.5 }}>{section.title}</NavSectionTitle>
            )}
            <List disablePadding>
              {open
                ? section.items.map((item) => (
                    <NavNode key={item.to ?? item.label} item={item} depth={0} onNavigate={onNavigate} />
                  ))
                : section.items.map((item) => (
                    <RailRoot key={item.to ?? item.label} item={item} onNavigate={onNavigate} />
                  ))}
            </List>
          </Fragment>
        ))}
      </Box>

      {/* Footer: app title + version, centered. Fixed height = FOOTER_HEIGHT so
          it aligns with the pinned page-action footer's top edge. */}
      {/* Collapsed rail: leave the footer square empty (no title, no version). */}
      <Stack sx={{ height: FOOTER_HEIGHT, justifyContent: 'center', px: 2, textAlign: 'center' }}>
        {open && (
          <>
            <FieldLabel noWrap>{appTitle}</FieldLabel>
            <Caption noWrap sx={{ color: 'text.disabled' }}>
              v{version}
            </Caption>
          </>
        )}
      </Stack>
    </Stack>
  )
}

/**
 * Collapsible navigation sidebar — its presentation comes from the
 * SidebarProvider's {@link SidebarMode}:
 * - `permanent`, desktop/tablet: docked mini-variant drawer (full ↔ icon rail via the chevron).
 * - `permanent`, mobile (< md) or `drawer` at any width: an overlay drawer opened by a SidebarTrigger.
 * - `disabled`: nothing at all (the content area gets the full viewport).
 */
const DashboardSidebar = (props: DashboardSidebarProps) => {
  const { mode, overlay, drawerOpen, closeDrawer, railOpen } = useSidebar()

  if (mode === 'disabled') return null

  if (overlay) {
    return (
      <Drawer
        variant="temporary"
        open={drawerOpen}
        onClose={closeDrawer}
        ModalProps={{ keepMounted: true }}
        sx={{ '& .MuiDrawer-paper': { width: WIDTH_OPEN, display: 'flex', flexDirection: 'column' } }}
      >
        <SidebarInner {...props} />
      </Drawer>
    )
  }

  return (
    <MiniDrawer variant="permanent" open={railOpen}>
      <SidebarInner {...props} />
    </MiniDrawer>
  )
}

export default DashboardSidebar
