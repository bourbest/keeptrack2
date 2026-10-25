import { useTheme } from '@mui/material'
import { type LucideIcon, type LucideProps } from 'lucide-react'
import { ICON_SIZES, type IconSize } from '../theme/iconSizes'
import { schemePalette, type PaletteColorKey } from '../theme/vars'

export type { IconSize }

/** Icon color presets, resolved from the theme palette (scheme-aware, never a
 *  baked literal): any palette color (built-in or augmented), the `action`/
 *  `disabled` action colors, or `inherit` to take the surrounding text color. */
export type IconColor = 'inherit' | 'action' | 'disabled' | PaletteColorKey

export interface IconProps extends Omit<LucideProps, 'ref' | 'size' | 'color'> {
  /** The lucide icon component, e.g. `Lock` (pass the component, not an element). */
  icon: LucideIcon
  /** Size preset (default `md`). */
  size?: IconSize
  /** Color preset (default `inherit`). */
  color?: IconColor
}

// Resolve a color preset off the theme palette. `schemePalette` follows the
// active scheme (light/dark) and falls back gracefully on non-cssVariables
// themes. `inherit` → undefined so lucide keeps its `currentColor` default.
const useColor = (color: IconColor): string | undefined => {
  const palette = schemePalette(useTheme())
  switch (color) {
    case 'inherit':
      return undefined
    case 'action':
      return palette.action.active
    case 'disabled':
      return palette.action.disabled
    default:
      return palette[color].main
  }
}

/**
 * The single way to render a (lucide) icon in the app. Locks size and color to
 * closed preset scales — `<Icon icon={Lock} size="sm" color="warning" />` —
 * instead of arbitrary `size={n}` numbers and hand-written
 * `color="var(--mui-palette-…)"` strings, so icons stay visually consistent and
 * follow light/dark automatically. All other lucide props (`strokeWidth`,
 * `style`, `className`, handlers) pass through.
 */
const Icon = ({ icon: LucideComponent, size = 'md', color = 'inherit', ...rest }: IconProps) => {
  const resolvedColor = useColor(color)
  return <LucideComponent size={ICON_SIZES[size]} color={resolvedColor} {...rest} />
}

export default Icon
