// Must run before any yup schema is built (see yup-locale.ts).
import './i18n/yup-locale'
import AppErrorBoundary from '@src/components/Error/AppErrorBoundary'
import HideBootSplash from '@src/components/Layout/HideBootSplash'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Router from './containers/Router'
import AuthProvider from './providers/AuthProvider'
import DialogProvider from './providers/DialogProvider'
import I18nProvider from './providers/I18nProvider'
import SnackbarProvider from './providers/SnackbarProvider'
import ThemeProvider from './theme/ThemeProvider'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      gcTime: Infinity,
      refetchOnWindowFocus: false,
      retry: false,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <ThemeProvider>
        <AppErrorBoundary>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <SnackbarProvider>
                <DialogProvider>
                  <Router />
                  <HideBootSplash />
                  <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
                </DialogProvider>
              </SnackbarProvider>
            </AuthProvider>
          </QueryClientProvider>
        </AppErrorBoundary>
      </ThemeProvider>
    </I18nProvider>
  </StrictMode>,
)
