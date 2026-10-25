export { default as AppErrorBoundary, type AppErrorBoundaryProps } from './AppErrorBoundary'
export { default as ErrorAlert, type ErrorAlertProps } from './ErrorAlert'
// The provider component is intentionally NOT exported: apps mount the single
// `GlobalProvider` (which composes it internally). The props type stays public for
// `GlobalProvider`'s `error` config.
export type { ErrorProviderProps } from './ErrorProvider'
export { default as ErrorOutcome, type ErrorOutcomeProps } from './ErrorOutcome'
export { useErrorHandler, type ErrorHandlerApi } from './useErrorHandler'
export { describeError, getErrorMessage, getFieldErrors } from './describeError'
export { defaultRegistry } from './registry'
export * from './hooks'
export * from './TranslatedError'
export * from './types'
