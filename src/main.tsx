import { LocaleProvider } from '@ds/core/i18n'
import {
  AppErrorBoundary,
  AppLoader,
  DesignSystemThemeProvider,
  DialogProvider,
  ErrorProvider,
  FeatureSwitchProvider,
  SnackbarProvider,
} from '@ds/ui'
import { LocalizationProvider } from '@mui/x-date-pickers'
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Router from './containers/Router'
import AuthProvider from './providers/AuthProvider'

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

// @ds/ui's GlobalDesignSystemProvider stack, with its MSAL AuthProvider swapped for the app's mock one.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LocaleProvider>
      <AppLoader>
        <QueryClientProvider client={queryClient}>
          <DesignSystemThemeProvider>
            <LocalizationProvider dateAdapter={AdapterDateFns}>
              <AuthProvider>
                <FeatureSwitchProvider>
                  <SnackbarProvider>
                    <DialogProvider>
                      <ErrorProvider>
                        <AppErrorBoundary>
                          <Router />
                          <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
                        </AppErrorBoundary>
                      </ErrorProvider>
                    </DialogProvider>
                  </SnackbarProvider>
                </FeatureSwitchProvider>
              </AuthProvider>
            </LocalizationProvider>
          </DesignSystemThemeProvider>
        </QueryClientProvider>
      </AppLoader>
    </LocaleProvider>
  </StrictMode>,
)
