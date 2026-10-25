import { forwardRef } from 'react'
import { Link, LinkProps as RouterLinkProps } from 'react-router-dom'

// Anything that isn't an in-app route — an absolute URL, a `mailto:` / `tel:`
// scheme, a protocol-relative `//`, or a bare `#` — must render as a raw <a>,
// not the router link (which would mis-treat it as a route). In-app paths (a
// plain string, or a `to` object) keep the router link for SPA navigation,
// even with an explicit target.
const RAW_HREF = /^([a-z][a-z0-9+.-]*:|\/\/|#)/i

type LinkComponentProps = Omit<RouterLinkProps, 'to'> & { href: RouterLinkProps['to'] }

const LinkComponent = forwardRef<HTMLAnchorElement, LinkComponentProps>(({ href, target, rel, ...other }, ref) => {
  const rawAnchor = typeof href === 'string' && RAW_HREF.test(href)
  // `_blank` gets the safe rel unless the caller set one — centralised here so
  // every new-tab link (raw or routed) is protected against reverse tabnabbing.
  const safeRel = rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined)

  if (rawAnchor) {
    return <a ref={ref} href={href} target={target} rel={safeRel} {...other} />
  }

  // Map href (MUI) -> to (react-router)
  return <Link ref={ref} to={href} target={target} rel={safeRel} {...other} />
})
LinkComponent.displayName = 'LinkComponent'

export default LinkComponent
