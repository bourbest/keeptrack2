import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { CssBaseline, GlobalStyles, ThemeProvider as MuiThemeProvider } from '@mui/material'
import { useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { printColorSchemeStyles } from './print-color-scheme'
import { createAppTheme } from './theme'

/** Rebuilt on language change for MUI's component locale. */
const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const { i18n } = useTranslation()
  const theme = useMemo(() => createAppTheme(i18n.resolvedLanguage), [i18n.resolvedLanguage])

  return (
    <MuiThemeProvider theme={theme}>
      <CssBaseline />
      <GlobalStyles styles={printColorSchemeStyles} />
      {children}
    </MuiThemeProvider>
  )
}

export default ThemeProvider
