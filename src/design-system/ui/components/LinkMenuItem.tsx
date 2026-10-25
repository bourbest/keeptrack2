import { MenuItem, type MenuItemProps } from '@mui/material'
import { forwardRef } from 'react'
import LinkComponent from '../theme/LinkComponent'

export type LinkMenuItemProps = Omit<MenuItemProps<'a'>, 'component'> & {
  /** Destination. `LinkComponent` routes in-app paths client-side and renders external / `mailto:` / `tel:` / new-tab hrefs as a raw anchor. */
  href: string
}

/**
 * A `MenuItem` that navigates. A bare `href` on MUI's `MenuItem` is inert — it
 * renders an `<li>`, and the browser ignores `href` on an `<li>`. This renders
 * the item through the theme `LinkComponent`, which routes in-app paths
 * client-side (react-router) and falls back to a raw `<a>` for external,
 * `mailto:`/`tel:`, protocol-relative, or new-tab links.
 */
export const LinkMenuItem = forwardRef<HTMLAnchorElement, LinkMenuItemProps>(function LinkMenuItem(
  { href, ...props },
  ref,
) {
  return <MenuItem {...props} ref={ref} component={LinkComponent} href={href} />
})
