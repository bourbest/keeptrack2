import { isHttpError } from './http-error'
import type { TFunction } from 'i18next'
import { TranslatedError } from './translated-error'

export interface ErrorDescription {
  title: string
  message: string
  /** HTTP status, when the error came from `http`. */
  status?: number
}

/** A backend error body carrying a readable message, e.g. `{ "message": "..." }`. */
const backendMessage = (data: unknown): string | undefined =>
  typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string'
    ? data.message
    : undefined

/** Turns anything thrown into user-facing text. */
export const describeError = (error: unknown, t: TFunction): ErrorDescription => {
  const title = t('errors.title')

  if (error instanceof TranslatedError) return { title, message: String(t(error.key, error.values)) }

  if (isHttpError(error)) {
    const { status, data } = error
    if (status === undefined) return { title, message: t('errors.network') }
    if (status === 401 || status === 403)
      return { title: t('errors.forbiddenTitle'), message: t('errors.forbidden'), status }
    if (status === 404) return { title: t('errors.notFoundTitle'), message: t('errors.notFound'), status }
    if (status === 409) return { title, message: t('errors.conflict'), status }
    if (status === 413) return { title, message: t('errors.tooLarge'), status }
    if (status < 500) return { title, message: backendMessage(data) ?? t('errors.badRequest'), status }
    return { title, message: t('errors.server'), status }
  }

  return { title, message: t('errors.unexpected') }
}
