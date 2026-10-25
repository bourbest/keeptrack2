import { styled, type SxProps, type Theme } from '@mui/material'
import type { LucideIcon, LucideProps } from 'lucide-react'
import { schemePalette, type PaletteColorKey } from '../../theme/vars'
import Icon from '../Icon'

/**
 * Palette key driving a tile's tint and glyph color: every palette entry with a
 * `.main` (built-in or app-augmented). Alias of the shared `PaletteColorKey`
 * (same type as the grid's `RowPalette` / ActionList's `ActionColor`), so an
 * app-augmented palette entry (`theme.palette.brand.main`) works with no change.
 */
export type IconTileColor = PaletteColorKey

// A subset of the `Icon` size scale, so the tile's `size` doubles as the glyph
// preset passed straight to `Icon` (no separate mapping to keep in sync).
export type IconTileSize = 'xs' | 'sm' | 'md' | 'lg'

export interface IconTileProps {
  /**
   * The lucide icon component to render, passed by reference — `icon={LayoutDashboard}`,
   * not `icon={<LayoutDashboard />}`. The tile renders and sizes it.
   */
  icon: LucideIcon
  /** Palette key driving the tint and glyph color. Default: `'primary'`. */
  color?: IconTileColor
  /**
   * Size preset — scales tile box, glyph, and corner radius together.
   * Default: `'md'`.
   */
  size?: IconTileSize
  /**
   * Extra props forwarded to the underlying lucide icon — e.g. `strokeWidth`,
   * `data-testid`, a `className`. **Size and color are owned by the tile**
   * (driven by `size` / `color`) and cannot be set here.
   */
  iconProps?: Omit<LucideProps, 'ref' | 'size' | 'color'>
  /** Styling escape hatch applied to the tile root. */
  sx?: SxProps<Theme>
}

// Each preset scales the tile box and the corner radius (a multiple of
// `theme.shape.borderRadius`); the glyph is sized by passing `size` straight to
// `Icon`. `md`'s 40px box matches the hand-rolled tile in `StatCard`.
interface SizePreset {
  box: number
  radius: number
}
const SIZES: Record<IconTileSize, SizePreset> = {
  xs: { box: 24, radius: 0.5 },
  sm: { box: 32, radius: 0.75 },
  md: { box: 40, radius: 1 },
  lg: { box: 56, radius: 1.25 },
}

// Size + tint geometry generated once per (size, color) combination via styled
// rather than an inline object rebuilt each render (the StatCard / FieldsetCard /
// DashedButton convention). The tint reads the design system's soft `.background`
// token off the scheme-aware palette, so every palette and both modes are covered
// with no per-color branching.
const Root = styled('span', {
  shouldForwardProp: (prop) => prop !== 'tileColor' && prop !== 'tileSize',
})<{ tileColor: IconTileColor; tileSize: IconTileSize }>(({ theme, tileColor, tileSize }) => {
  const preset = SIZES[tileSize]
  return {
    width: preset.box,
    height: preset.box,
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Number(theme.shape.borderRadius) * preset.radius,
    backgroundColor: schemePalette(theme)[tileColor].background,
  }
})

/**
 * A decorative icon on a rounded, palette-tinted square — the "feature tile" icon
 * at the top-left of a stat card or section header. One prop picks the glyph, one
 * the palette, one the size; the tinted surface falls out of the theme.
 *
 * Always decorative: the root is `aria-hidden`, so it never enters the
 * accessibility tree. Naming lives in the adjacent (consumer-translated) text.
 * For an actionable icon use `TooltipIconButton`.
 */
const IconTile = ({ icon, color = 'primary', size = 'md', iconProps, sx }: IconTileProps) => (
  <Root tileColor={color} tileSize={size} aria-hidden sx={sx}>
    {/* size/color spread last so the tile's presets always win over `iconProps`. */}
    <Icon icon={icon} {...iconProps} size={size} color={color} />
  </Root>
)

export default IconTile
