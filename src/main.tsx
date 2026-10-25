// Must run before any yup schema is built (see yup-locale.ts).
import './i18n/yup-locale'
import { queryClient } from '@src/api/query-client'
import ReauthenticationHandler from '@src/components/Auth/ReauthenticationHandler'
import AppErrorBoundary from '@src/components/Error/AppErrorBoundary'
import HideBootSplash from '@src/components/Layout/HideBootSplash'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Router from './containers/Router'
import AuthProvider from './providers/AuthProvider'
import DialogProvider from './providers/DialogProvider'
import I18nProvider from './providers/I18nProvider'
import SnackbarHost from './providers/SnackbarHost'
import ThemeProvider from './theme/ThemeProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <ThemeProvider>
        <AppErrorBoundary>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <DialogProvider>
                <Router />
                <ReauthenticationHandler />
                <SnackbarHost />
                <HideBootSplash />
                <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
              </DialogProvider>
            </AuthProvider>
          </QueryClientProvider>
        </AppErrorBoundary>
      </ThemeProvider>
    </I18nProvider>
  </StrictMode>,
)
