// Must run before any yup schema is built (see yup-locale.ts).
import './i18n/yup-locale'
import { isMockApi } from '@src/api/mock-mode'
import { queryClient } from '@src/api/query-client'
import ReauthenticationHandler from '@src/components/Auth/ReauthenticationHandler'
import AppErrorBoundary from '@src/components/Error/AppErrorBoundary'
import HideBootSplash from '@src/components/Layout/HideBootSplash'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { LucideProvider } from 'lucide-react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Router from './containers/Router'
import AuthProvider from './providers/AuthProvider'
import DialogProvider from './providers/DialogProvider'
import I18nProvider from './providers/I18nProvider'
import SnackbarHost from './providers/SnackbarHost'
import ThemeProvider from './theme/ThemeProvider'

// The mock answers the API before the first request. `DEV` must stay inline: the build drops the import only when the
// condition is a literal `false` here (rolldown does not fold `isMockApi` across modules).
if (import.meta.env.DEV && isMockApi) {
  const { startMockServer } = await import('./api/mock/server')
  await startMockServer()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <ThemeProvider>
        {/* The icons' default size; 16 in a small button. */}
        <LucideProvider size={18}>
          <AppErrorBoundary>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <DialogProvider>
                  <Router />
                  <ReauthenticationHandler />
                  <SnackbarHost />
                  <HideBootSplash />
                  {/* Not under Playwright: its floating button covers the bottom-right corner (pagination). */}
                  {!navigator.webdriver && <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />}
                </DialogProvider>
              </AuthProvider>
            </QueryClientProvider>
          </AppErrorBoundary>
        </LucideProvider>
      </ThemeProvider>
    </I18nProvider>
  </StrictMode>,
)
