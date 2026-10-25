import type { DefaultNamespace, TFunction } from '@ds/core/i18n'
import { isHttpError } from '@ds/core/utils/http'
import { MultiTranslatedError, TranslatedError } from './TranslatedError'
import { AnyError, BackendException, BackendFieldError, ErrorDescriptor } from './types'

export const getErrorMessage = (error: AnyError, defaultMessage?: string) => {
  if (typeof error === 'string') return error
  if (isHttpError(error)) {
    if (typeof error.data === 'string') {
      return error.data || defaultMessage
    } else if (error.data instanceof Object) {
      if ((error.data as BackendException)?.message) {
        return (error.data as BackendException)?.message
      }
      // Fallback to the default error message if no specific message is found
      // Could add more specific handling based on the structure of other error types
    }
  }
  if (error instanceof Error) return error.message
  return defaultMessage
}

// Wire-tolerant shape of one `fieldErrors` array entry: the exception pipeline
// of Workers-based services serializes `FieldError` with default (PascalCase)
// property casing, while camelCase-configured serializers emit
// `fieldName`/`error` — accept both.
interface WireFieldError {
  fieldName?: string
  FieldName?: string
  error?: string
  Error?: string
}

// Normalize a backend FluentValidation failure (`type: 'FieldValidations'`,
// thrown as `SchemaValidationException` server-side) into flat
// `{ fieldName, error }` pairs — e.g. to map them onto form fields with
// `setError`. Returns undefined when `error` is anything else.
export const getFieldErrors = (error: AnyError): BackendFieldError[] | undefined => {
  if (!isHttpError(error)) return undefined
  const data = error.data as Partial<BackendException> | undefined
  if (data?.type !== 'FieldValidations' || !data.fieldErrors) return undefined
  if (Array.isArray(data.fieldErrors)) {
    return (data.fieldErrors as WireFieldError[])
      .map(({ fieldName, FieldName, error: message, Error: pascalMessage }) => ({
        fieldName: fieldName ?? FieldName ?? '',
        error: message ?? pascalMessage ?? '',
      }))
      .filter(({ error: message }) => message)
  }
  return Object.entries(data.fieldErrors).flatMap(([fieldName, messages]) =>
    Array.isArray(messages) ? messages.map((message) => ({ fieldName, error: message })) : [],
  )
}

// Classify + resolve an error in one pass. Pure; the single home for all error
// branching (`useErrorMessages` is `describeError(...).messages`). `t` keeps it
// out of React; `defaultMessage` is the generic fallback for transport/unknown.
export const describeError = (
  error: AnyError,
  t: TFunction,
  defaultMessage?: string,
): ErrorDescriptor => {
  const genericMessages = (): string[] => {
    const message = error ? getErrorMessage(error, defaultMessage ?? t('error', { ns: 'global' })) : undefined
    return message ? [message] : []
  }

  if (error instanceof MultiTranslatedError) {
    return {
      kind: 'translated',
      messages: error.messages.map(({ key, options, ns }) => t(key as never, { ...options, ns } as never) as unknown as string),
      raw: error,
    }
  }
  if (error instanceof TranslatedError) {
    const { key, options, ns } = error as TranslatedError<DefaultNamespace>
    return { kind: 'translated', messages: [t(key as never, { ...options, ns } as never) as unknown as string], raw: error }
  }

  if (isHttpError(error)) {
    const status = error.status
    if (status === undefined) {
      return { kind: 'network', status, messages: genericMessages(), raw: error }
    }
    const fieldErrors = getFieldErrors(error)
    if (fieldErrors?.length) {
      return {
        kind: 'fieldValidation',
        status,
        fieldErrors,
        messages: fieldErrors.map(({ error: message }) => message),
        raw: error,
      }
    }
    if (status === 409) {
      return { kind: 'conflict', status, messages: [t('conflict', { ns: 'global' })], raw: error }
    }
    if (status === 404) return { kind: 'notFound', status, messages: genericMessages(), raw: error }
    if (status === 401 || status === 403) {
      return { kind: 'unauthorized', status, messages: genericMessages(), raw: error }
    }
    // Fixed generic message, not the raw body (often an internal stack trace).
    if (status !== undefined && status >= 500) {
      return { kind: 'serverError', status, messages: [t('serverError', { ns: 'global' })], raw: error }
    }
    return { kind: 'unknown', status, messages: genericMessages(), raw: error }
  }

  return { kind: 'unknown', messages: genericMessages(), raw: error }
}
