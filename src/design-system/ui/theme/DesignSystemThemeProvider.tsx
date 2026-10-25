// Bundle Inter (the app typeface): no runtime dependency on Google Fonts. Weights
// mirror the scale used across the theme (regular → bold).
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { DateFnsLocaleProvider } from '@ds/core/date'
import { CssBaseline, ThemeProvider as MUIThemeProvider } from '@mui/material'
import { useMemo, type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { createCustomTheme, CustomThemeOptions } from './theme'

/**
 * Design-system theme provider — applies the KeepTrack theme (light/dark color
 * schemes, CSS variables enabled so `ThemeModePicker` works) and rebuilds it when
 * the language changes (MUI component locales).
 */
export interface DesignSystemThemeProviderProps extends Omit<CustomThemeOptions, 'language'> {
  children: JSX.Element
}

const DesignSystemThemeProvider = ({ children, overrides }: DesignSystemThemeProviderProps) => {
  const {
    i18n: { resolvedLanguage },
  } = useTranslation()
  const customTheme = useMemo(
    () => createCustomTheme({ language: resolvedLanguage, overrides }),
    [resolvedLanguage, overrides],
  )

  return (
    <MUIThemeProvider theme={customTheme}>
      <CssBaseline />
      {/* Sets the date-fns default locale from the active language, so date
          utilities/cells format correctly without per-call `{ locale }`. */}
      <DateFnsLocaleProvider>{children}</DateFnsLocaleProvider>
    </MUIThemeProvider>
  )
}

export default DesignSystemThemeProvider
