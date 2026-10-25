import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import DefaultErrorPage from './DefaultErrorPage'
import { describeError } from './describeError'
import ErrorAlert from './ErrorAlert'
import { useOptionalErrorContext } from './ErrorProvider'
import { defaultRegistry, resolvePresentation } from './registry'
import { surfaceFor } from './surface'
import { AnyError, ErrorHost, ErrorOverrides } from './types'

export interface ErrorOutcomeProps {
  error: AnyError
  overrides?: ErrorOverrides
  // Close button on the inline alert. Ignored by other surfaces.
  onDismiss?: () => void
  // Picks the surface for a `contextual` role. Default `form`.
  host?: ErrorHost
}

// Renders an error per its resolved role and host. The role + host resolve to a
// surface (`surfaceFor`): the `inlineAlert` / `errorPage` surfaces render here;
// `snackbar` / `dialog` are performed by the provider. Without a provider,
// degrades to an inline alert for every surface.
const ErrorOutcome = ({ error, overrides, onDismiss, host = 'form' }: ErrorOutcomeProps) => {
  const { t } = useTranslation()
  const ctx = useOptionalErrorContext()
  const registry = ctx?.registry ?? defaultRegistry

  const { descriptor, presentation, surface } = useMemo(() => {
    const descriptor = describeError(error, t)
    const presentation = resolvePresentation(descriptor, registry, t, overrides)
    return { descriptor, presentation, surface: surfaceFor(presentation.role, host) }
  }, [error, t, registry, overrides, host])

  // Perform a provider-owned surface (`snackbar` / `dialog`) ONCE per error
  // occurrence. The effect also depends on `presentation`/`descriptor`, whose
  // identities change every render when `overrides` (an inline `onError` object)
  // or `registry` aren't referentially stable — without this guard that re-fires
  // `present()` on each render, reopening a dismissed dialog or re-popping a
  // snackbar in a loop. Keyed on the raw `error` (stable until a new failure).
  const presentedError = useRef<AnyError>(undefined)
  useEffect(() => {
    if (!error || surface === 'inlineAlert' || surface === 'errorPage') {
      presentedError.current = undefined
      return
    }
    if (presentedError.current === error) return
    presentedError.current = error
    ctx?.present(surface, presentation, descriptor)
  }, [error, surface, presentation, descriptor, ctx])

  if (!error) return null

  if (presentation.role === 'contextual') {
    if (presentation.node !== undefined) return <>{presentation.node}</>
    if (surface === 'errorPage') {
      // Render the page surface as a component (not a bare `renderPage(...)`
      // call) so its hooks get their own scope. Called inline, a surface that
      // uses hooks (the default page calls `useTranslation`) would graft them
      // onto ErrorOutcome's hook list only on the `errorPage` branch — and a
      // re-render into a different role (e.g. `blocking`) would then drop them,
      // tripping "Rendered fewer hooks than expected".
      const RenderPage = ctx?.renderPage ?? DefaultErrorPage
      return <RenderPage descriptor={descriptor} presentation={presentation} />
    }
    if (surface === 'inlineAlert') {
      return (
        <ErrorAlert error={descriptor.raw} onClose={onDismiss}>
          {presentation.message}
        </ErrorAlert>
      )
    }
  }

  // snackbar / dialog performed above; without a provider, fall back to inline.
  if (!ctx) return <ErrorAlert error={descriptor.raw} onClose={onDismiss} />
  return null
}

export default ErrorOutcome
