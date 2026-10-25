// The provider component is intentionally NOT exported: apps mount the single
// `GlobalProvider` (which composes it internally) rather than wiring providers by
// hand. The hook + the props type (for `GlobalProvider`'s `snackbar` config) stay public.
export { useSnackbar } from './SnackbarProvider'
export type { SnackbarProviderProps } from './SnackbarProvider'
export type { ShowSnackbarOptions, SnackbarContextValue } from './types'
