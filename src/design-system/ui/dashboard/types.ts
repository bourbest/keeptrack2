import type { LucideIcon } from 'lucide-react'

export interface NavItem {
  /**
   * Route path, routed via the theme's LinkComponent (e.g. '/reports'). Omit
   * for a group node that only holds `children`. May be combined with
   * `children`: the node then both navigates to `to` AND expands its subtree
   * (the chevron toggles expansion independently).
   */
  to?: string

  /**
   * Click handler for an *action* item — e.g. opening a dialog. Set this instead
   * of `to` to render the row as a button that runs the handler rather than
   * navigating. An item is a link (`to`), an action (`onClick`), or a group
   * (`children`); the mobile drawer still closes after the handler runs.
   */
  onClick?: () => void

  label: string
  /**
   * Icon component, e.g. `HomeIcon` (the component itself, not an element).
   * Required on top-level items (see `RootNavItem`) because the collapsed rail
   * renders roots as icons. Optional on nested children — they only show, with
   * labels, when expanded.
   */
  icon?: LucideIcon
  /**
   * Optional child items — turns this entry into an expandable group. Nesting
   * is supported to any depth. A group with `children` and no `to` toggles its
   * subtree instead of navigating; a group that also has a `to` navigates AND
   * expands (its chevron stays an independent toggle).
   */
  children?: NavItem[]
  /**
   * Optional count/indicator shown as a `Badge` on the item's icon — e.g. an
   * unread-message count. A number or short string (`'9+'`); rendered in both the
   * open rows and the collapsed rail. Items with a badge should have an `icon`.
   */
  badge?: number | string
  /**
   * Match the active/selected state on the EXACT path only. By default an item is
   * active when the URL equals `to` OR is nested under it (`/x` also matches
   * `/x/y`), so a section stays highlighted on its sub-pages. Set `end` when a
   * sibling item owns those sub-paths — e.g. an "Applications" item at `/credits`
   * next to a "New application" whose children live at `/credits/…/add` — so only
   * the exact route highlights. Mirrors react-router `NavLink`'s `end`.
   */
  end?: boolean
}

/**
 * A top-level navigation item. `icon` is **required** here: the collapsed rail
 * renders roots as icons only (the label becomes a tooltip), so every root needs
 * one. Nested `children` remain plain `NavItem`s (icon optional).
 */
export type RootNavItem = NavItem & { icon: LucideIcon }

/**
 * A group of top-level nav items under an optional section heading. The `title`
 * renders as a `FieldSectionTitle` subheader in the open panel (hidden in the
 * collapsed rail, which shows a divider between sections instead).
 */
export interface NavSection {
  title?: string
  items: RootNavItem[]
}
