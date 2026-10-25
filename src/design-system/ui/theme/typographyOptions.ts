import type { ThemeOptions } from '@mui/material'

// Inter is the app typeface (bundled via @fontsource in DesignSystemThemeProvider).
// The system stack is the offline/loading fallback.
const FONT_FAMILY = ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Arial', 'sans-serif'].join(',')

/** A whole-pixel size as rem (root stays at MUI's 16px `htmlFontSize`). Sizes are
 *  written in px here so it stays obvious that every one lands on a whole pixel. */
const px = (size: number) => `${size / 16}rem`

/**
 * Line height as the unitless ratio that lands the line box on `line` px — the same
 * whole-pixel discipline as {@link px}, written as the box we want rather than as a
 * factor nobody can picture. Material's own leading is set for running text and is
 * loose for a heading and its deck: `SubsectionTitle` over `SubsectionSubtitle` came
 * out 49px, overshooting the 40px icon tile beside it in a dialog header. 22 + 18
 * puts the pair on exactly that 40.
 */
const leading = (line: number, size: number) => line / size

/**
 * Every size below is a whole-pixel constant — never a scale factor.
 *
 * MUI derives sizes from `coef = fontSize / 14` and multiplies *every* internal
 * `theme.typography.pxToRem(n)` by it (Badge 12, Chip 13, Tooltip 11, Button
 * 13/15, TableCell 12, SvgIcon 24, …). Those `n` share no common factor, so no
 * coef below 1 keeps them on whole pixels: the old `fontSize: 12.6` (coef 0.9)
 * put ~all text on fractional px. Chrome snaps a font's ascent/descent to whole
 * pixels, so fractional sizes sit visibly off-centre inside the fixed-height
 * boxes those components use (a 10.8px "99+" rode 1.4px above its 20px badge).
 *
 * So `fontSize` stays 14 (coef exactly 1) and the ~10%-smaller scale is declared
 * per variant instead. Keep every value a whole px through `px()`.
 */
export const typography: ThemeOptions['typography'] = {
  fontFamily: FONT_FAMILY,
  fontSize: 14,
  h1: { fontSize: px(86) },
  h2: { fontSize: px(54) },
  h3: { fontSize: px(43) },
  // Compact productivity scale: PageTitle=h4 24/600, SectionTitle=h5 18/600,
  // SubsectionTitle (card title)=h6 16/600. Body 14, secondary/labels 13.
  h4: { fontSize: px(24), fontWeight: 600, lineHeight: leading(32, 24) },
  h5: { fontSize: px(18), fontWeight: 600, lineHeight: leading(26, 18) },
  h6: { fontSize: px(16), fontWeight: 600, lineHeight: leading(22, 16) },
  subtitle1: { fontSize: px(14) },
  subtitle2: { fontSize: px(13), lineHeight: leading(18, 13) },
  body1: { fontSize: px(14) },
  body2: { fontSize: px(13) },
  // Buttons read as labels, not shout-y all-caps (matches the mockup CTAs).
  button: { fontSize: px(13), textTransform: 'none', fontWeight: 600 },
  // `caption` (drives Caption/HelperText/Placeholder and the app-bar contact line)
  // sits a step above Material's 12px — the smaller size read too small in the header.
  caption: { fontSize: px(13) },
  overline: { fontSize: px(11) },
}
