import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import { useDialog } from '../dialog'
import { useSnackbar } from '../snackbar'
import DefaultErrorPage from './DefaultErrorPage'
import { mergeRegistry } from './registry'
import { ErrorSurface } from './surface'
import {
  BlockingPresentation,
  ErrorDescriptor,
  ErrorOverrides,
  ErrorPageSurface,
  ErrorPresentation,
  ErrorRegistry,
} from './types'

export interface ErrorContextValue {
  registry: ErrorRegistry
  // Performs the provider-owned surfaces: `snackbar` and `dialog`. The inline /
  // page surfaces are rendered by `ErrorOutcome` itself and never reach here.
  present: (surface: ErrorSurface, presentation: ErrorPresentation, descriptor: ErrorDescriptor) => void
  renderPage: ErrorPageSurface
}

const ErrorContext = createContext<ErrorContextValue | null>(null)

// Strict accessor (`useErrorHandler`): throws without a provider.
export const useErrorContext = (): ErrorContextValue => {
  const ctx = useContext(ErrorContext)
  if (!ctx) throw new Error('useErrorHandler was used outside of an <ErrorProvider>.')
  return ctx
}

// Lenient accessor (`ErrorOutcome`): null degrades to an inline alert.
export const useOptionalErrorContext = (): ErrorContextValue | null => useContext(ErrorContext)

// Re-provide a captured `ErrorContext` value deeper in the tree. `DialogProvider`
// renders each dialog at *its own* position in the tree (a sibling of its
// children), so a dialog's content sits OUTSIDE the app's `ErrorProvider` — which
// is mounted as a descendant of `DialogProvider` (it consumes `useDialog`). Left
// alone, `ErrorOutcome` inside a dialog finds no context and degrades every error
// to an inline alert, so a 409 never opens its blocking dialog. The dialog host
// captures the context at its opener's call site (which *is* under `ErrorProvider`)
// and re-provides it here. A `null` value renders children unchanged.
export const ErrorContextBridge = ({
  value,
  children,
}: {
  value: ErrorContextValue | null
  children: ReactNode
}): ReactNode =>
  value ? <ErrorContext.Provider value={value}>{children}</ErrorContext.Provider> : children

export interface ErrorProviderProps {
  // Per-kind overrides merged over the library defaults.
  registry?: ErrorOverrides
  // Override the `page`-host error surface (your app's error-page design).
  surfaces?: { page?: ErrorPageSurface }
  children: ReactNode
}

// Mounted once at the app root, inside `SnackbarProvider` and `DialogProvider`
// (it consumes both). Without it, surfaces degrade to inline alerts; with it,
// roles unlock (reload dialog, snackbars, the page surface).
const ErrorProvider = ({ registry: overrides, surfaces, children }: ErrorProviderProps) => {
  const registry = useMemo(() => mergeRegistry(overrides), [overrides])
  const snackbar = useSnackbar()
  const renderPage = surfaces?.page ?? DefaultErrorPage

  // Read by the `useDialog` options below; set before `open()` to take effect.
  const [spec, setSpec] = useState<BlockingPresentation | null>(null)
  const errorDialog = useDialog<void, void>({
    title: spec?.title ?? '',
    content: spec?.content ?? null,
    confirmLabel: spec?.confirmLabel,
    cancelLabel: spec?.cancelLabel,
    confirmTone: spec?.confirmTone,
    hideCancel: spec?.hideCancel,
    onConfirm: () => spec?.onConfirm?.(),
  })

  const present = useCallback(
    (surface: ErrorSurface, presentation: ErrorPresentation, descriptor: ErrorDescriptor) => {
      if (surface === 'snackbar') {
        const message = presentation.role === 'contextual' ? presentation.message : undefined
        snackbar.showError(message ?? (descriptor.messages.join('\n') || undefined))
      } else if (surface === 'dialog' && presentation.role === 'blocking') {
        setSpec(presentation)
        void errorDialog.open()
      }
    },
    [snackbar, errorDialog],
  )

  const value = useMemo<ErrorContextValue>(
    () => ({ registry, present, renderPage }),
    [registry, present, renderPage],
  )

  return <ErrorContext.Provider value={value}>{children}</ErrorContext.Provider>
}

export default ErrorProvider
