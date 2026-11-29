import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'
import { describeError } from './describe-error'
import { HttpError, isHttpError, isPageError } from './http-error'
import { TranslatedError } from './translated-error'
import { TranslatedFieldError } from './translated-field-error'

/** Echoes the key (and the values) so that a test sees which text was picked. */
const t = ((key: string, values?: unknown) =>
  values ? `${key} ${JSON.stringify(values)}` : key) as unknown as TFunction

const failure = (status?: number, data?: unknown) => new HttpError('failed', status, data)

describe('describeError', () => {
  it('shows a TranslatedError with its values', () => {
    expect(describeError(new TranslatedError('errors.conflict'), t)).toEqual({
      title: 'errors.title',
      message: 'errors.conflict',
    })
    expect(describeError(new TranslatedError('clients.archived_other', { count: 3 }), t)).toEqual({
      title: 'errors.title',
      message: 'clients.archived_other {"count":3}',
    })
  })

  it('shows a TranslatedFieldError like a TranslatedError', () => {
    expect(describeError(new TranslatedFieldError('oldPassword', 'errors.conflict'), t).message).toBe('errors.conflict')
  })

  it('reports a network error when no response arrived', () => {
    expect(describeError(failure(), t)).toEqual({ title: 'errors.title', message: 'errors.network' })
  })

  it.each([401, 403])('reports %i as access denied', (status) => {
    expect(describeError(failure(status), t)).toEqual({
      title: 'errors.forbiddenTitle',
      message: 'errors.forbidden',
      status,
    })
  })

  it('reports 404 as not found', () => {
    expect(describeError(failure(404), t)).toEqual({
      title: 'errors.notFoundTitle',
      message: 'errors.notFound',
      status: 404,
    })
  })

  it('reports 409 as a conflict', () => {
    expect(describeError(failure(409), t)).toEqual({ title: 'errors.title', message: 'errors.conflict', status: 409 })
  })

  it('reports 413 as too large', () => {
    expect(describeError(failure(413), t)).toEqual({ title: 'errors.title', message: 'errors.tooLarge', status: 413 })
  })

  it('shows the backend message of another 4xx', () => {
    expect(describeError(failure(400, { message: 'Nom déjà utilisé' }), t)).toEqual({
      title: 'errors.title',
      message: 'Nom déjà utilisé',
      status: 400,
    })
    expect(describeError(failure(499, { message: 'Trop tard' }), t).message).toBe('Trop tard')
  })

  it.each([
    ['no body', undefined],
    ['a null body', null],
    ['a text body', 'Bad Request'],
    ['a body without message', { code: 'X' }],
    ['a body with a non-text message', { message: 42 }],
  ])('falls back to the generic text of a 4xx with %s', (_name, data) => {
    expect(describeError(failure(400, data), t)).toEqual({
      title: 'errors.title',
      message: 'errors.badRequest',
      status: 400,
    })
  })

  it('hides the backend message of a 5xx', () => {
    expect(describeError(failure(500, { message: 'stack trace' }), t)).toEqual({
      title: 'errors.title',
      message: 'errors.server',
      status: 500,
    })
    expect(describeError(failure(503), t).message).toBe('errors.server')
  })

  it('reports anything else as unexpected', () => {
    expect(describeError(new Error('boom'), t)).toEqual({ title: 'errors.title', message: 'errors.unexpected' })
    expect(describeError('boom', t).message).toBe('errors.unexpected')
  })
})

describe('isHttpError', () => {
  it('only matches an HttpError', () => {
    expect(isHttpError(failure(500))).toBe(true)
    expect(isHttpError(new Error('x'))).toBe(false)
  })
})

describe('isPageError', () => {
  it('is true for 403 and 404 only', () => {
    expect(isPageError(failure(403))).toBe(true)
    expect(isPageError(failure(404))).toBe(true)
    for (const status of [undefined, 400, 401, 409, 500]) expect(isPageError(failure(status))).toBe(false)
  })
})
