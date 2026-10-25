import { alpha, createTheme, type PaletteColorOptions, type PaletteOptions } from '@mui/material'

// MUI's color augmenter — derives `light`/`dark`/`contrastText` from a single
// `main` per Material's spec (tonalOffset for the shades, the 3:1 contrast
// threshold for the text color). We only declare each `main` and let this
// compute the rest, then layer on the design system's soft background/border
// alpha tokens. Light/dark schemes differ only in the alpha weights.
const { augmentColor } = createTheme().palette
/** A palette color's source: a `main` hex, or `main` plus an explicit
 *  `contrastText` to override the auto-computed foreground. */
export type ColorInput = string | { main: string; contrastText?: string }
const asColor = (input: ColorInput) => (typeof input === 'string' ? { main: input } : input)

export const lightColor = (input: ColorInput): PaletteColorOptions => {
  const { main, contrastText } = asColor(input)
  const augmented = augmentColor({ color: { main, ...(contrastText && { contrastText }) } })
  return {
    ...augmented,
    background: alpha(main, 0.1),
    backgroundHover: alpha(main, 0.16),
    border: alpha(main, 0.4),
    // Foreground for a soft-tinted surface (chip, banner): the deepened shade, which
    // is what reads on a 10%-alpha fill of the same hue.
    soft: augmented.dark,
  }
}
export const darkColor = (input: ColorInput): PaletteColorOptions => {
  const { main, contrastText } = asColor(input)
  const augmented = augmentColor({ color: { main, ...(contrastText && { contrastText }) } })
  return {
    ...augmented,
    background: alpha(main, 0.16),
    backgroundHover: alpha(main, 0.24),
    border: alpha(main, 0.3),
    // In dark every color's `main` is already a light tint, so it reads directly on the
    // soft fill — no deepened shade, which would be muddy here. Defining `soft` per
    // scheme is what lets the Chip/Alert overrides stop branching on the scheme.
    soft: augmented.main,
  }
}

/**
 * KeepTrack "Fresh" identity: cyan primary, teal secondary.
 *
 * Light fills are the 600 shades (#0284C7 / #0D9488): the brand 500s (#0EA5E9 /
 * #14B8A6) only give 2.8:1 / 2.5:1 under white text. The 500s stay as the dark
 * scheme's colors (≥7:1 on the dark page), where they carry dark text.
 */
const FRESH = {
  light: { primary: '#0284c7', secondary: '#0d9488' },
  dark: { primary: '#06b6d4', secondary: '#14b8a6' },
}

/** Original logo colors — the wordmark and the boot splash, not the UI. */
export const LEGACY = { navy: '#123f63', green: '#20a17f' }

export const RATING_ANCHORS: { light: string[]; dark: string[] } = {
  light: ['#065f46', '#115e59', '#0577a8', '#92400e', '#9a3412', '#991b1b'],
  dark: ['#6ee7b7', '#5eead4', '#5ecaf7', '#fcd34d', '#fdba74', '#fca5a5'],
}

export const lightPalette: PaletteOptions = {
  primary: lightColor(FRESH.light.primary),
  secondary: lightColor(FRESH.light.secondary),
  // The interactive accent (focus rings, selected nav row, tab indicator, links, …).
  accent: lightColor(FRESH.light.primary),
  legacy: LEGACY,
  error: lightColor('#dc2626'),
  warning: lightColor('#d97706'),
  info: lightColor('#0577a8'),
  success: lightColor('#16a34a'),
  // rating1…rating6 are a perceptual gradient sampled by `useRatingScale` —
  // re-tunes should keep the anchors evenly spaced in OKLCH (see
  // https://oklch.com, mind the L/C/H progression, not just the hex).
  rating1: lightColor(RATING_ANCHORS.light[0]),
  rating2: lightColor(RATING_ANCHORS.light[1]),
  rating3: lightColor(RATING_ANCHORS.light[2]),
  rating4: lightColor(RATING_ANCHORS.light[3]),
  rating5: lightColor(RATING_ANCHORS.light[4]),
  rating6: lightColor(RATING_ANCHORS.light[5]),
  // Status hues (soft chips).
  purple: lightColor('#9333ea'),
  blue: lightColor('#2563eb'),
  teal: lightColor('#0d9488'),
  sky: lightColor('#0ea5e9'),
  background: {
    // teal-50 page; white cards sit on it.
    default: '#f0fdfa',
    paper: '#ffffff',
    elevated: '#ffffff',
    field: '#ffffff',
    // slate-50 — a shade recessed from the white paper it sits on: a dialog's action
    // band, a selection card's rest fill.
    sunken: '#f8fafc',
  },
  action: {
    hover: '#f0fdfa',
    selected: '#ccfbf1',
  },
  // Light table header: a quiet slate band, not a brand fill.
  tableHead: { bg: '#f8fafc', fg: '#475569' },
  // The dialog scrim: slate-900 at 50%. A neutral veil, not a brand tint.
  overlay: alpha('#0f172a', 0.5),
  Tooltip: { bg: '#0f172a' },
  text: {
    primary: '#0f172a',
    secondary: '#64748b',
    disabled: '#94a3b8',
    hint: '#64748b',
  },
  divider: '#e2e8f0',
}

export const darkPalette: PaletteOptions = {
  // Dark text on the bright fills (white would be ~2.5:1).
  primary: darkColor({ main: FRESH.dark.primary, contrastText: '#0f172a' }),
  secondary: darkColor({ main: FRESH.dark.secondary, contrastText: '#0f172a' }),
  accent: darkColor({ main: FRESH.dark.primary, contrastText: '#0f172a' }),
  legacy: LEGACY,
  error: darkColor('#f87171'),
  warning: darkColor('#fbbf24'),
  info: darkColor('#30bbf5'),
  success: darkColor('#4ade80'),
  rating1: darkColor(RATING_ANCHORS.dark[0]),
  rating2: darkColor(RATING_ANCHORS.dark[1]),
  rating3: darkColor(RATING_ANCHORS.dark[2]),
  rating4: darkColor(RATING_ANCHORS.dark[3]),
  rating5: darkColor(RATING_ANCHORS.dark[4]),
  rating6: darkColor(RATING_ANCHORS.dark[5]),
  // Status hues — lighter *-400 tints so soft-chip text reads on dark surfaces.
  purple: darkColor('#c084fc'),
  blue: darkColor('#60a5fa'),
  teal: darkColor('#2dd4bf'),
  sky: darkColor('#38bdf8'),
  background: {
    default: '#0f172a',
    paper: '#162536',
    // Menus, popovers, dialogs, tooltips — a step above the cards.
    elevated: '#1e3347',
    field: '#162536',
    sunken: '#122030',
  },
  action: {
    hover: '#1e3a4f',
    selected: '#164e63',
  },
  tableHead: { bg: '#1e3347', fg: '#f1f5f9' },
  // The dialog scrim: pure black at 60% — slate-900 is the page itself in dark.
  overlay: alpha('#000000', 0.6),
  Tooltip: { bg: '#1e3347' },
  text: {
    primary: '#f1f5f9',
    secondary: '#94a3b8',
    disabled: '#64748b',
    hint: '#94a3b8',
  },
  divider: '#334155',
}
