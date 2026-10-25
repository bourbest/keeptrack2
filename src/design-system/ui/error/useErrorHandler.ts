import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from './describeError'
import { useErrorContext } from './ErrorProvider'
import { resolvePresentation } from './registry'
import { surfaceFor } from './surface'
import { AnyError, ErrorOverrides } from './types'

export interface ErrorHandlerApi {
  // Report an error not bound to a rendered surface (a bare mutation, a query
  // `onError`). Runs it through the registry under the `detached` host, where a
  // `contextual` result surfaces as a snackbar and `blocking` as a dialog.
  report: (error: AnyError, overrides?: ErrorOverrides) => void
}

// The imperative `detached` host. Requires an `<ErrorProvider>`.
export const useErrorHandler = (): ErrorHandlerApi => {
  const { t } = useTranslation()
  const { registry, present } = useErrorContext()

  const report = useCallback(
    (error: AnyError, overrides?: ErrorOverrides) => {
      if (!error) return
      const descriptor = describeError(error, t)
      const presentation = resolvePresentation(descriptor, registry, t, overrides)
      present(surfaceFor(presentation.role, 'detached'), presentation, descriptor)
    },
    [t, registry, present],
  )

  return useMemo(() => ({ report }), [report])
}
