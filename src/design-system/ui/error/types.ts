import type { TFunction } from '@ds/core/i18n'
import type { HttpError } from '@ds/core/utils/http'
import type { ReactNode } from 'react'
import type { Tone } from '../button'

// One FluentValidation failure as serialized by the backend's
// `SchemaValidationException` (`Iceberg.Common.Validations`).
export interface BackendFieldError {
  fieldName: string
  error: string
}

export interface BackendException {
  message: string
  type: string
  // Present when `type === 'FieldValidations'`. `SchemaValidationException`
  // sends an array of `{ fieldName, error }` entries; ASP.NET model-state
  // conversion sends a `{ field: [messages] }` dictionary instead.
  fieldErrors?: BackendFieldError[] | Record<string, string[]>
}

export type AnyError = string | HttpError<BackendException> | HttpError | Error | null | undefined

export type ErrorKind =
  | 'fieldValidation'
  | 'conflict' // 409
  | 'notFound' // 404
  | 'unauthorized' // 401 / 403
  | 'serverError' // 5xx — generic message, raw body not surfaced
  | 'network' // no response
  | 'translated' // a TranslatedError / MultiTranslatedError
  | 'unknown'

// Normalized, classified error. `messages` are already localized.
export interface ErrorDescriptor {
  kind: ErrorKind
  status?: number
  messages: string[]
  fieldErrors?: BackendFieldError[] // only when kind === 'fieldValidation'
  raw: AnyError
}

// A presentation's semantic role — what the error should do, not which widget
// renders it. The host then resolves the role to a concrete surface (see
// `surfaceFor` in `surface.ts`); that surface enum stays internal so consumers
// only ever pick an intent:
//
//   role \ host  | form         | page       | dialog       | detached (report)
//   -------------|--------------|------------|--------------|------------------
//   contextual   | inline alert | error page | inline alert | snackbar
//   blocking     | dialog       | dialog     | dialog       | dialog

// Shown in place; the host picks the surface. `node` overrides the rendered
// node, `title` is used by the page surface. `message` defaults to the messages.
export interface ContextualPresentation {
  role: 'contextual'
  message?: ReactNode
  title?: ReactNode
  node?: ReactNode
}

// A dialog, fed to the provider's `useDialog`. `onConfirm` is the recovery
// (e.g. reload); omit to just acknowledge.
export interface BlockingPresentation {
  role: 'blocking'
  title: ReactNode
  content: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** Confirm button tone that flows into the dialog (e.g. `'destructive'` for a wipe-and-reload). */
  confirmTone?: Tone
  hideCancel?: boolean
  onConfirm?: () => void
}

// A role + payload. No "suppress" variant — a resolved error always surfaces.
export type ErrorPresentation = ContextualPresentation | BlockingPresentation

// Where an error surfaces — picks the surface for a `contextual` role.
export type ErrorHost = 'form' | 'page' | 'dialog'

// Renders a `contextual` error as a full-page state (the `page` host).
export type ErrorPageSurface = (args: {
  descriptor: ErrorDescriptor
  presentation: ContextualPresentation
}) => ReactNode

// Receives `t` for localized dialog text. `undefined` defers to the next tier.
export type ErrorHandler = (descriptor: ErrorDescriptor, t: TFunction) => ErrorPresentation | undefined

export type ErrorRegistry = Record<ErrorKind, ErrorHandler>

// Per-call-site override: intercept selected kinds, defer the rest.
export type ErrorOverrides = Partial<Record<ErrorKind, ErrorHandler>>
