import { Link, type LinkProps } from '@mui/material'
import { styled } from '@mui/material/styles'
import type { ComponentType } from 'react'

/**
 * The brand link back home for the dashboard app bar. styled (not sx) — static,
 * non-theme styling; renders as an inline-flex link that wraps tight to the logo,
 * inherits color, and drops the underline so the consumer's `logo` node looks
 * unchanged.
 *
 * Annotated as `ComponentType<LinkProps>` so its exported type stays portable
 * (a bare `styled()` export otherwise leaks `@mui/system` internals — TS2742).
 */
const LogoLink = styled(Link)({
  display: 'inline-flex',
  alignItems: 'center',
  color: 'inherit',
  textDecoration: 'none',
}) as ComponentType<LinkProps>

export default LogoLink
