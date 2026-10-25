import type { PaletteOptions } from '@mui/material'

/** Original logo colors — the wordmark and the boot splash only, never the UI. */
export const LEGACY = { navy: '#123f63', green: '#20a17f' }

// "Fresh" identity: cyan primary, teal secondary.
// Light fills use the 600 shades: white text on the brand 500s (#0ea5e9 / #14b8a6) is only 2.8:1 / 2.5:1.
// Dark keeps the brighter shades (≥7:1 on the page) with dark text on fills.
// The app bar is deep cyan (sky-900) in both schemes; its content renders in the dark scheme.
const HEADER = '#0c4a6e'

export const lightPalette: PaletteOptions = {
  primary: { main: '#0284c7', contrastText: '#ffffff' },
  secondary: { main: '#0d9488', contrastText: '#ffffff' },
  legacy: LEGACY,
  background: { default: '#f8fafc', paper: '#ffffff', elevated: '#ffffff', header: HEADER },
  text: { primary: '#0f172a', secondary: '#64748b', disabled: '#94a3b8' },
  divider: '#e2e8f0',
  action: { hover: '#f0fdfa', selected: '#ccfbf1' },
}

export const darkPalette: PaletteOptions = {
  primary: { main: '#06b6d4', contrastText: '#0f172a' },
  secondary: { main: '#14b8a6', contrastText: '#0f172a' },
  legacy: LEGACY,
  background: { default: '#0f172a', paper: '#162536', elevated: '#1e3347', header: HEADER },
  text: { primary: '#f1f5f9', secondary: '#94a3b8', disabled: '#64748b' },
  divider: '#334155',
  action: { hover: '#1e3a4f', selected: '#164e63' },
}
