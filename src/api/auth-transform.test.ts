import { HttpError } from '@src/errors/http-error'
import { TranslatedError } from '@src/errors/translated-error'
import { TranslatedFieldError } from '@src/errors/translated-field-error'
import { describe, expect, it } from 'vitest'
import { toChangePasswordError, toLoginError, toUser } from './auth-transform'

describe('signed-in user', () => {
  const dto = { id: 'u1', username: 'lea', firstName: 'Léa', lastName: 'Roy', organismRole: 'coordo', roles: [] }

  it('reads the full name, the organism role and the permissions of the roles', () => {
    const user = toUser({ ...dto, roles: ['formsManager'] })
    expect(user.permissions).toContain('formTemplates.manage')
    expect(user).toEqual({
      id: 'u1',
      username: 'lea',
      name: 'Léa Roy',
      firstName: 'Léa',
      lastName: 'Roy',
      organismRole: 'coordo',
      permissions: user.permissions,
    })
  })

  it('trims the full name of a user without last name, and keeps a null organism role', () => {
    expect(toUser({ ...dto, lastName: '', organismRole: null })).toMatchObject({ name: 'Léa', organismRole: null })
  })
})

describe('sign-in error', () => {
  it('turns a refusal into the invalid credentials message', () => {
    const error = toLoginError(new HttpError('x', 401, { message: 'Mauvais' }))
    expect(error).toBeInstanceOf(TranslatedError)
    expect((error as TranslatedError).key).toBe('login.invalidCredentials')
    expect((toLoginError(new HttpError('x', 401)) as TranslatedError).key).toBe('login.invalidCredentials')
  })

  it('tells a disabled account apart by the server message', () => {
    const error = toLoginError(new HttpError('x', 401, { message: 'Le compte a été désactivé' }))
    expect((error as TranslatedError).key).toBe('login.accountDisabled')
  })

  it('leaves any other error as is', () => {
    const server = new HttpError('x', 500, { message: 'Le compte a été désactivé' })
    expect(toLoginError(server)).toBe(server)
    const network = new HttpError('x')
    expect(toLoginError(network)).toBe(network)
    const other = new Error('x')
    expect(toLoginError(other)).toBe(other)
  })
})

describe('change password error', () => {
  it('puts a wrong current password on its field', () => {
    const error = toChangePasswordError(new HttpError('x', 400, { message: 'Mot de passe invalide' }))
    expect(error).toBeInstanceOf(TranslatedFieldError)
    expect(error).toMatchObject({ field: 'oldPassword', key: 'profile.password.invalidOldPassword' })
  })

  it('leaves any other error as is', () => {
    const otherMessage = new HttpError('x', 400, { message: 'Autre' })
    expect(toChangePasswordError(otherMessage)).toBe(otherMessage)
    const noData = new HttpError('x', 400)
    expect(toChangePasswordError(noData)).toBe(noData)
    const otherStatus = new HttpError('x', 401, { message: 'Mot de passe invalide' })
    expect(toChangePasswordError(otherStatus)).toBe(otherStatus)
    const other = new Error('x')
    expect(toChangePasswordError(other)).toBe(other)
  })
})
