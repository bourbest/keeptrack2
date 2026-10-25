import type { Ref } from 'react'
import { createPath, Link, useInRouterContext, type LinkProps } from 'react-router'

// MUI passes unknown props through to its `LinkComponent`: a link can carry router state (`useFromHere`).
declare module '@mui/material/ButtonBase' {
  interface ButtonBaseOwnProps {
    /** Router location state of an `href` link. */
    state?: LinkProps['state']
  }
}

declare module '@mui/material/Link' {
  interface LinkOwnProps {
    /** Router location state. */
    state?: LinkProps['state']
  }
}

type LinkComponentProps = Omit<LinkProps, 'to' | 'state'> & {
  href: LinkProps['to']
  state?: unknown
  ref?: Ref<HTMLAnchorElement>
}

// A scheme (`https:`, `mailto:`…) or a protocol-relative URL leaves the app.
const isExternal = (href: LinkProps['to']) => typeof href === 'string' && /^([a-z][a-z\d+.-]*:|\/\/)/i.test(href)

/**
 * MUI's link component (see `components.ts`): `href` on a Button, ListItemButton, Link… navigates through the router.
 * A plain `<a>` for external URLs and outside the router (the last-resort error page renders above it), without the
 * router `state`.
 */
const LinkComponent = ({ href, state, ...props }: LinkComponentProps) => {
  const inRouter = useInRouterContext()

  if (!inRouter || isExternal(href)) return <a href={typeof href === 'string' ? href : createPath(href)} {...props} />
  return <Link to={href} state={state} {...props} />
}

export default LinkComponent
