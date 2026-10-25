import { MenuItem, type MenuItemProps } from '@mui/material'
import { type ElementType, type HTMLAttributeAnchorTarget } from 'react'
import LinkComponent from '../theme/LinkComponent'

/**
 * Props of a menu item: everything a `MenuItem` takes EXCEPT `component` (this
 * component owns the element), plus an optional `href`. With `href` the item is a
 * routed link; without it, it's a plain item — a `<Select>` option (`value`), an
 * `onClick` action, or a static row.
 */
export interface ActionMenuItemProps extends Omit<MenuItemProps, 'component'> {
  /** When set, the item is a link: in-app paths route client-side via the theme `LinkComponent`; external / `mailto:` / `tel:` / new-tab hrefs render a raw `<a>`. */
  href?: string
  /** `<a target>` — only meaningful together with `href`. */
  target?: HTMLAttributeAnchorTarget
}

/**
 * The one menu item — used for every menu entry; raw `<MenuItem>` stays
 * eslint-banned. A dev declares behavior by prop, never the element:
 *
 * - `href` → a routed link (the theme `LinkComponent`: SPA nav for in-app paths,
 *   a raw `<a>` for external / `mailto:` / `tel:` / new-tab).
 * - `value` → a `<Select>` option.
 * - `onClick` → an action item.
 * - none → a plain, static row.
 *
 * Except for the `href`-link handling it's a transparent pass-through to
 * `MenuItem`, so every prop MUI injects on menu children (`value`, `selected`,
 * `onClick`, `autoFocus`, `tabIndex`, `data-value`, …) flows straight through and
 * it behaves identically wherever a raw `MenuItem` used to.
 */
export const ActionMenuItem = ({ href, target, ...props }: ActionMenuItemProps) => {
  if (href != null) {
    // `as ElementType` widens the adapter so the (li-based) MenuItem props above
    // still type-check; at runtime the theme LinkComponent maps href → the router.
    return <MenuItem {...props} component={LinkComponent as ElementType} href={href} target={target} />
  }
  return <MenuItem {...props} />
}
ActionMenuItem.displayName = 'ActionMenuItem'
