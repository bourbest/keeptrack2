import { createTheme, Theme, ThemeOptions } from '@mui/material'
import { frFR as coreFr } from '@mui/material/locale'
import type { Shadows } from '@mui/material/styles'
import { GridLocaleText } from '@mui/x-data-grid'
import { frFR as dataGridFR } from '@mui/x-data-grid/locales'
import { frFR as datePickerFr } from '@mui/x-date-pickers/locales'
import './mui-augmentation'
import { components } from './overrides'
import { darkPalette, lightPalette } from './palette'
import { typography } from './typographyOptions'

// Design-system elevation scale, layered onto MUI's default `shadows` so the few
// surfaces we style read their shadow from the theme (`theme.shadows[n]`) instead
// of hardcoding it: 1 = subtle (raised controls / avatars), 2 = resting card
// surface, 3 = app bar. Higher indices keep MUI's defaults (menus, dialogs, …).
const shadows = [...createTheme().shadows] as Shadows
shadows[1] = '0 1px 2px 0 rgba(15, 23, 42, 0.06)'
shadows[2] = '0 1px 3px 0 rgba(15, 23, 42, 0.12), 0 1px 2px 0 rgba(15, 23, 42, 0.07)'
shadows[3] = '0 4px 6px -1px rgba(15, 23, 42, 0.12), 0 2px 4px -2px rgba(15, 23, 42, 0.1)'

// Composition root: palette (./palette), typography (./typographyOptions), and
// component overrides (./overrides) assembled into the design-system theme.
const BASE_THEME: ThemeOptions = {
  // Class-based color schemes so `ThemeModePicker` (useColorScheme().setMode) can
  // override the OS preference. Baked in so the toggle works without per-app setup.
  cssVariables: { colorSchemeSelector: 'class' },
  shape: { borderRadius: 6 },
  spacing: 7.2, // 8 * 0.9 — ~10% tighter spacing globally (all padding/margins/gaps)
  // `lg` = 1280px — the standard page content width (PageContainer's default
  // `maxWidth`), matched to the mockup's `max-w-7xl` (1280) so centered pages leave
  // the same side margins as the mockup rather than a narrower 1216 column. `values`
  // replaces rather than merges, so the rest of the default breakpoints are respecified.
  breakpoints: {
    values: { xs: 0, sm: 600, md: 900, lg: 1280, xl: 1536 },
  },
  colorSchemes: {
    light: { palette: lightPalette },
    dark: { palette: darkPalette },
  },
  typography,
  components,
  shadows,
}

const customGridFRLocaleOverride: Partial<GridLocaleText> = {
  // La traduction est tout simplement manquante dans la locale frFR de MUI Grid
  paginationDisplayedRows: ({ from, to, count, estimated }) => {
    if (!estimated) {
      return `${from}–${to} de ${count !== -1 ? count : `plus de ${to}`}`
    }
    const estimatedLabel = estimated && estimated > to ? `d'environ ${estimated}` : `de plus de ${to}`
    return `${from}–${to} ${count !== -1 ? `de ${count}` : estimatedLabel}`
  },
}

dataGridFR.components.MuiDataGrid.defaultProps.localeText = {
  ...dataGridFR.components.MuiDataGrid.defaultProps.localeText,
  ...customGridFRLocaleOverride,
}

export const getMUITranslations = (language: string | undefined) =>
  language === 'fr' ? [coreFr, dataGridFR, datePickerFr] : []

export interface CustomThemeOptions {
  language?: string
  overrides?: ThemeOptions
}

export const createCustomTheme = ({ language, overrides }: CustomThemeOptions): Theme =>
  createTheme(BASE_THEME, overrides ?? {}, ...getMUITranslations(language))
