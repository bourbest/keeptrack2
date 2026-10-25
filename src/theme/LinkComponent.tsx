import type { Ref } from 'react'
import { createPath, Link, useInRouterContext, type LinkProps } from 'react-router'

type LinkComponentProps = Omit<LinkProps, 'to'> & { href: LinkProps['to']; ref?: Ref<HTMLAnchorElement> }

// A scheme (`https:`, `mailto:`…) or a protocol-relative URL leaves the app.
const isExternal = (href: LinkProps['to']) => typeof href === 'string' && /^([a-z][a-z\d+.-]*:|\/\/)/i.test(href)

/**
 * MUI's link component (see `components.ts`): `href` on a Button, ListItemButton, Link… navigates through the router.
 * A plain `<a>` for external URLs and outside the router (the last-resort error page renders above it); MUI only
 * passes anchor attributes, so no router-only prop reaches it.
 */
const LinkComponent = ({ href, ...props }: LinkComponentProps) => {
  const inRouter = useInRouterContext()

  if (!inRouter || isExternal(href)) return <a href={typeof href === 'string' ? href : createPath(href)} {...props} />
  return <Link to={href} {...props} />
}

export default LinkComponent
