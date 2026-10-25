import type { CSSObject, Theme } from '@mui/material'
import type { IconSize } from './iconSizes'

/**
 * Unified height scale for interactive controls — buttons and text inputs — so a
 * button and an input that share the same `size` line up pixel-for-pixel. The
 * single source both consumers read (`MuiButton` + the input overrides), the same
 * way `ICON_SIZES` is the one scale shared across icon consumers so the two can't
 * drift.
 *
 * Each size is *responsive* across two tiers:
 * - **touch** — phones *and* tablets, which are both finger-driven, so they share
 *   one roomier height. Applies below the `lg` breakpoint (< 1280px), which keeps
 *   tablets (portrait & landscape) on the touch tier.
 * - **desktop** — pointer devices from `lg` up: a compact height.
 *
 * All three sizes apply to both buttons *and* inputs — MUI inputs natively stop at
 * `small`/`medium`, so `large` is unlocked via module augmentation (see
 * `mui-augmentation.tsx`) and lets an input line up with a `large` button.
 */
export type ControlSize = 'small' | 'medium' | 'large'

/** Breakpoint at/above which controls switch from the touch tier to the compact desktop tier. */
const DESKTOP_BREAKPOINT = 'lg'

interface ResponsiveHeight {
  /** Touch tier (phones + tablets, below `lg`) — roomier for fingers. */
  touch: number
  /** Desktop tier (`lg` and up) — compact, for pointer devices. */
  desktop: number
}

export const CONTROL_HEIGHTS: Record<ControlSize, ResponsiveHeight> = {
  small: { touch: 40, desktop: 32 },
  medium: { touch: 44, desktop: 36 },
  large: { touch: 48, desktop: 40 },
}

/**
 * Rendered height of a `Chip`. Not part of the control scale — a chip is content, not
 * a control — but shared from here so the fields that have to *measure* chip rows (the
 * multiline `ControlledChipsField` box) can't drift from `MuiChip`'s own height.
 */
export const CHIP_HEIGHT = 24

/**
 * Control size → the icon size that *fits inline* within it — an icon beside a
 * button label, or an input adornment/chevron. Deliberately a notch smaller than
 * the control so the glyph sits inside it rather than filling it, and always small
 * enough that e.g. a `small`'s icon fits a `small` control.
 */
export const ICON_SIZE_FOR_CONTROL: Record<ControlSize, IconSize> = {
  small: 'xs',
  medium: 'sm',
  large: 'md',
}

/**
 * Control size → the icon size for an *icon-only* control (`IconButton`), where the
 * glyph is the content and so runs a notch larger than an inline icon while still
 * fitting the square.
 */
export const ICON_SIZE_FOR_ICON_BUTTON: Record<ControlSize, IconSize> = {
  small: 'sm',
  medium: 'md',
  large: 'lg',
}

/** MUI input `size` → `ControlSize`; defaults to `medium` when unset. */
export const inputControlSize = (size?: ControlSize): ControlSize => size ?? 'medium'

/**
 * Responsive `minHeight` for a control of the given size: touch-first, overridden
 * to the compact desktop height from `lg` up. Used by both buttons and the input
 * shell — `minHeight` (not a fixed `height`) so content that must grow keeps
 * working: a wrapping button label, or an Autocomplete/chips input whose tags wrap
 * onto extra rows (MUI doesn't flag those as `multiline`, so they'd be clipped by a
 * fixed height). Single-line inputs collapse to exactly this height once
 * {@link controlInputReset} removes the input's own (much taller) vertical padding.
 */
export const controlMinHeight = (theme: Theme, size: ControlSize): CSSObject => ({
  minHeight: CONTROL_HEIGHTS[size].touch,
  [theme.breakpoints.up(DESKTOP_BREAKPOINT)]: { minHeight: CONTROL_HEIGHTS[size].desktop },
})

/**
 * Responsive vertical margin that pads a control of fixed visual `height` up to the
 * shared CONTROL_HEIGHTS footprint for `size` — used by the Switch, whose compact
 * 20px track can't be squared, so it still lines up row-for-row with a square
 * Checkbox/Radio (and with text inputs) of the same size, touch→desktop.
 */
export const controlVerticalMargin = (theme: Theme, size: ControlSize, height: number): CSSObject => ({
  marginBlock: (CONTROL_HEIGHTS[size].touch - height) / 2,
  [theme.breakpoints.up(DESKTOP_BREAKPOINT)]: {
    marginBlock: (CONTROL_HEIGHTS[size].desktop - height) / 2,
  },
})

/**
 * Responsive negative block margin that seats a control of `size` in `room` of block
 * space: the hit-box overhangs into the surrounding padding instead of growing the
 * line it sits on. The inverse of {@link controlVerticalMargin}. `room` is CSS — the
 * theme's spacing is a `var()` expression, so it can't be resolved to px here.
 */
export const controlBlockOverhang = (theme: Theme, size: ControlSize, room: string): CSSObject => {
  const overhang = (height: number) => `min(0px, calc((${room} - ${height}px) / 2))`
  return {
    marginBlock: overhang(CONTROL_HEIGHTS[size].touch),
    [theme.breakpoints.up(DESKTOP_BREAKPOINT)]: { marginBlock: overhang(CONTROL_HEIGHTS[size].desktop) },
  }
}

/**
 * Responsive square size (`width` + `height`) for a control that must stay square
 * (icon buttons, checkbox/radio glyphs), so it lines up in height with a
 * button/input of the same size while keeping its square/circular shape.
 */
export const controlSquare = (theme: Theme, size: ControlSize): CSSObject => ({
  width: CONTROL_HEIGHTS[size].touch,
  height: CONTROL_HEIGHTS[size].touch,
  [theme.breakpoints.up(DESKTOP_BREAKPOINT)]: {
    width: CONTROL_HEIGHTS[size].desktop,
    height: CONTROL_HEIGHTS[size].desktop,
  },
})

/**
 * Responsive negative inline margins that collapse the slack a squared selection
 * control's {@link controlSquare} footprint leaves around its glyph — on **both**
 * inline sides, so the control contributes only the glyph's width to the inline flow:
 *
 * - start side: the **glyph**, not the hit-box, lines up with the left edge of the
 *   fields beside it
 * - end side: the label sits the container's own `gap` from the glyph, instead of that
 *   gap plus a footprint's worth of dead space
 *
 * The square hit-box is untouched — it simply overhangs symmetrically (into the grid
 * gutter on the start side, under the label on the end side, which is clickable
 * anyway as part of the `FormControlLabel`). Logical properties keep it
 * direction-agnostic for RTL.
 *
 * `glyph` is the rendered icon's px size (see `ICON_SIZES`). Needed because the
 * footprint is responsive, so the slack — and therefore the offset it would otherwise
 * introduce — differs per tier.
 *
 * `axis: 'both'` collapses the block axis too, for a control that must line up with
 * the **first line** of a multi-line label rather than with a row of same-size
 * controls (the card checkbox's consent sentence). Left on `'inline'`, the footprint
 * still sets the row height — which is what keeps a one-line `FormControlLabel`
 * aligned with the inputs beside it.
 */
export const controlGlyphFlush = (
  theme: Theme,
  size: ControlSize,
  glyph: number,
  axis: 'inline' | 'both' = 'inline',
): CSSObject => {
  const slack = (height: number): number => -(height - glyph) / 2
  const margins = (height: number): CSSObject => ({
    marginInlineStart: slack(height),
    marginInlineEnd: slack(height),
    ...(axis === 'both' ? { marginBlock: slack(height) } : {}),
  })
  return {
    ...margins(CONTROL_HEIGHTS[size].touch),
    [theme.breakpoints.up(DESKTOP_BREAKPOINT)]: margins(CONTROL_HEIGHTS[size].desktop),
  }
}

/**
 * Drops the input element's vertical padding so its height is driven by the shell's
 * {@link controlMinHeight} — the text/adornments then centre via the root's
 * `inline-flex; align-items: center`, font-metric-independent. Horizontal padding is
 * left untouched. Harmless on multiline inputs, whose padding MUI already zeroes.
 */
export const controlInputReset: CSSObject = { paddingTop: 0, paddingBottom: 0 }

/**
 * Font size for the *editable text* of an input, pinned to 16px on the touch tier.
 *
 * iOS Safari zooms the viewport whenever a focused *editable* element's font-size is
 * under 16px — it assumes the text is too small to read while typing, and it applies
 * to a `contentEditable` surface just as it does to an `<input>`. Our inputs inherit
 * `body1` (14px), which trips that on every field focus. The usual workaround
 * (`maximum-scale=1` on the viewport) is *not* an option: suppressing pinch-zoom
 * breaks WCAG 1.4.4.
 *
 * `max(1rem, 16px)` clears the threshold while still growing with the user's
 * browser font-size setting (a bare `16px` would ignore it). The touch tier
 * already covers phones + tablets, so the compact desktop tier keeps inheriting
 * the theme scale — nothing changes on pointer devices.
 */
export const controlInputFontSize = (theme: Theme): CSSObject => ({
  fontSize: 'max(1rem, 16px)',
  [theme.breakpoints.up(DESKTOP_BREAKPOINT)]: { fontSize: 'inherit' },
})

/**
 * Font size for a *cell* field's editable text (the `ControlledCell*` suite): a step
 * below the theme scale so five fit a row. Only on the pointer tier — 12px is under the
 * 16px iOS-zoom threshold {@link controlInputFontSize} exists for.
 */
export const cellInputFontSize = (theme: Theme): CSSObject => ({
  fontSize: 'max(1rem, 16px)',
  [theme.breakpoints.up(DESKTOP_BREAKPOINT)]: { fontSize: '0.75rem' },
})
