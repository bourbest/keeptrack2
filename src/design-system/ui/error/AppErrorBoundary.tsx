import { Box } from '@mui/material'
import { Component, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionButton } from '../button'
import DefaultErrorPage from './DefaultErrorPage'
import { useOptionalErrorContext } from './ErrorProvider'
import type { ErrorDescriptor, ErrorPageSurface } from './types'

interface BoundaryProps {
  renderPage: ErrorPageSurface
  title: string
  message: string
  reloadLabel: string
  children: ReactNode
}

interface BoundaryState {
  error: Error | null
}

class ErrorBoundaryCore extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error }
  }

  render(): ReactNode {
    const { error } = this.state
    const { renderPage: RenderPage, title, message, reloadLabel, children } = this.props
    if (!error) return children

    const descriptor: ErrorDescriptor = { kind: 'unknown', messages: [message], raw: error }

    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
        <RenderPage descriptor={descriptor} presentation={{ role: 'contextual', title, message }} />
        <ActionButton emphasis="principal" onClick={() => window.location.reload()}>
          {reloadLabel}
        </ActionButton>
      </Box>
    )
  }
}

export interface AppErrorBoundaryProps {
  children: ReactNode
}

/**
 * Catches a render crash and shows the app's error page instead of
 * a blank document.
 *
 * Mounted for you by `GlobalDesignSystemProvider`, innermost, so the fallback can
 * use the theme, translations and whichever `page` surface the app configured. It
 * sits inside the providers rather than around them on purpose: a crash in the
 * provider stack itself has no themed surface left to render into, and catching it
 * here would mean rendering an unstyled page over a half-initialized app.
 *
 * Reload is the only honest recovery offered — a component that threw during
 * render has no state worth resuming from.
 */
const AppErrorBoundary = ({ children }: AppErrorBoundaryProps) => {
  const { t } = useTranslation('global')
  const ctx = useOptionalErrorContext()

  return (
    <ErrorBoundaryCore
      renderPage={ctx?.renderPage ?? DefaultErrorPage}
      title={t('crash.title')}
      message={t('crash.message')}
      reloadLabel={t('crash.reload')}
    >
      {children}
    </ErrorBoundaryCore>
  )
}

export default AppErrorBoundary
