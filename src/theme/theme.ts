import { createTheme, type ThemeOptions } from '@mui/material'
import { enUS, frFR } from '@mui/material/locale'
import { enUS as pickersEnUS, frFR as pickersFrFR } from '@mui/x-date-pickers/locales'
import { components } from './components'
import { darkPalette, lightPalette } from './palette'
import { typography } from './typography'

declare module '@mui/material/styles' {
  interface CssThemeVariables {
    enabled: true
  }
  interface Palette {
    legacy: { navy: string; green: string }
  }
  interface PaletteOptions {
    legacy?: { navy: string; green: string }
  }
  interface TypeBackground {
    /** Floating surfaces (menus, popovers, dialogs): white in light, a step above `paper` in dark. */
    elevated: string
    /** The app bar: the same color in both schemes. */
    header: string
  }
}

const options: ThemeOptions = {
  // Class-based schemes so ThemeModePicker can override the OS preference.
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: { palette: lightPalette },
    dark: { palette: darkPalette },
  },
  shape: { borderRadius: 8 },
  typography,
  components,
}

export const createAppTheme = (language: string | undefined) =>
  language === 'fr' ? createTheme(options, frFR, pickersFrFR) : createTheme(options, enUS, pickersEnUS)
