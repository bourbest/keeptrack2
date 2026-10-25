import { styled } from '@mui/material/styles'
import type { ComponentType, HTMLAttributes } from 'react'

/**
 * A single keyboard-cap badge — the visual building block of `Shortcut`. styled
 * (not sx) so the static styling is generated once; renders a semantic `<kbd>`
 * as an uppercase monospace cap. Lays out as a centered flex box so a glyph icon
 * (e.g. the return key) sits centered and baseline-aligned just like text.
 *
 * Internal to the shortcut module. Annotated as
 * `ComponentType<HTMLAttributes<HTMLElement>>` so its type stays portable (a bare
 * `styled()` export otherwise leaks `@mui/system` internals — TS2742).
 */
// A <kbd> cap's font is component-intrinsic chrome (monospace 11px uppercase
// keyboard glyph), not body typography — so it owns its font props directly
// rather than borrowing a semantic typography role.
/* eslint-disable @ds/ui/no-raw-typography-style */
const Kbd = styled('kbd')(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  verticalAlign: 'middle',
  padding: theme.spacing(0.25, 0.75),
  borderRadius: 2,
  border: '1px solid currentColor',
  opacity: 0.6,
  fontSize: 11,
  lineHeight: 1.2,
  fontFamily: 'monospace',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
})) as ComponentType<HTMLAttributes<HTMLElement>>
/* eslint-enable @ds/ui/no-raw-typography-style */

export default Kbd
