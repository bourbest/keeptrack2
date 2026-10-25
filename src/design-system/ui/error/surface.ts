import { ErrorHost, ErrorPresentation } from './types'

// The actual widget an error renders as. Internal to the error system: consumers
// express *intent* via a role (`contextual` / `blocking`); the (role, host) pair
// resolves to one of these surfaces. Not part of the public API.
export type ErrorSurface = 'inlineAlert' | 'errorPage' | 'snackbar' | 'dialog'

// The imperative `report()` path renders no host of its own — it's its own
// entry in the surface map, where a `contextual` error becomes a snackbar.
export type PresentationHost = ErrorHost | 'detached'

// Resolve a role to its surface for a given host:
//
//   role \ host  | form         | page       | dialog       | detached
//   -------------|--------------|------------|--------------|----------
//   contextual   | inline alert | error page | inline alert | snackbar
//   blocking     | dialog       | dialog     | dialog       | dialog
export const surfaceFor = (
  role: ErrorPresentation['role'],
  host: PresentationHost,
): ErrorSurface => {
  if (role === 'blocking') return 'dialog'
  switch (host) {
    case 'page':
      return 'errorPage'
    case 'detached':
      return 'snackbar'
    default:
      return 'inlineAlert'
  }
}
