import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { CssBaseline, GlobalStyles, ThemeProvider as MuiThemeProvider } from '@mui/material'
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { enCA, frCA } from 'date-fns/locale'
import { useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { printColorSchemeStyles } from './print-color-scheme'
import { createAppTheme } from './theme'

// Paper as dense as the old app's (Bootstrap's 992px print min-width shrunk to a Letter page: ~75%). Media queries
// still see the page's own width.
const printScaleStyles = { '@media print': { body: { zoom: 0.75 } } }

/** Rebuilt on language change for MUI's component locale and the date pickers' date-fns locale. */
const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const { i18n } = useTranslation()
  const theme = useMemo(() => createAppTheme(i18n.resolvedLanguage), [i18n.resolvedLanguage])

  return (
    <MuiThemeProvider theme={theme}>
      <CssBaseline />
      <GlobalStyles styles={printColorSchemeStyles} />
      <GlobalStyles styles={printScaleStyles} />
      <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={i18n.resolvedLanguage === 'en' ? enCA : frCA}>
        {children}
      </LocalizationProvider>
    </MuiThemeProvider>
  )
}

export default ThemeProvider
