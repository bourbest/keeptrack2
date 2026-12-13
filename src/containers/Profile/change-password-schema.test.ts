import '@src/i18n/yup-locale'
import { MIN_PASSWORD_LENGTH } from '@keeptrack/shared/passwords'
import { describe, expect, it } from 'vitest'
import { ValidationError } from 'yup'
import { changePasswordSchema } from './components/change-password-schema'

/** The failing paths and their message keys, `{}` when valid. */
const errorsOf = (input: object): Record<string, string[]> => {
  try {
    changePasswordSchema.validateSync(input, { abortEarly: false })
    return {}
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    const errors: Record<string, string[]> = {}
    for (const inner of error.inner)
      (errors[inner.path ?? ''] ??= []).push((inner.message as unknown as { key: string }).key)
    return errors
  }
}

/** The failing validation type of each path. */
const typesOf = (input: object) => {
  try {
    changePasswordSchema.validateSync(input, { abortEarly: false })
    return {}
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    return Object.fromEntries(error.inner.map((inner): [string, string | undefined] => [inner.path ?? '', inner.type]))
  }
}

describe('change password schema', () => {
  const values = { oldPassword: 'old', newPassword: 'nouveau-mdp', confirmPassword: 'nouveau-mdp' }

  it('requires the three fields', () => {
    expect(errorsOf(changePasswordSchema.getDefault())).toEqual({
      oldPassword: ['validation.required'],
      newPassword: ['validation.required'],
      confirmPassword: ['validation.required'],
    })
  })

  it('requires a new password of MIN_PASSWORD_LENGTH characters or more', () => {
    const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1)
    const exact = 'a'.repeat(MIN_PASSWORD_LENGTH)
    expect(errorsOf({ ...values, newPassword: short, confirmPassword: short })).toEqual({
      newPassword: ['validation.minLength'],
    })
    expect(errorsOf({ ...values, newPassword: exact, confirmPassword: exact })).toEqual({})
  })

  it('requires the confirmation to equal the new password, the old one accepted', () => {
    expect(errorsOf(values)).toEqual({})
    expect(
      errorsOf({ ...values, oldPassword: 'ancien-mdp', newPassword: 'ancien-mdp', confirmPassword: 'ancien-mdp' }),
    ).toEqual({})
    expect(errorsOf({ ...values, confirmPassword: 'other' })).toEqual({
      confirmPassword: ['validation.passwordMismatch'],
    })
  })

  it('reports no mismatch while the new password or the confirmation is empty', () => {
    expect(errorsOf({ ...values, newPassword: '' })).toEqual({ newPassword: ['validation.required'] })
    expect(errorsOf({ ...values, confirmPassword: '' })).toEqual({ confirmPassword: ['validation.required'] })
  })

  it('starts with empty fields', () => {
    expect(changePasswordSchema.getDefault()).toEqual({ oldPassword: '', newPassword: '', confirmPassword: '' })
  })

  it('names the length rule `min` and gives the minimum to the message', () => {
    const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1)
    try {
      changePasswordSchema.validateSyncAt('newPassword', { ...values, newPassword: short })
      expect.unreachable()
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error
      expect({ type: error.type, message: error.message as unknown }).toEqual({
        type: 'min',
        message: { key: 'validation.minLength', values: { min: MIN_PASSWORD_LENGTH } },
      })
    }
  })

  it('names the mismatch rule `equal`', () => {
    expect(typesOf({ ...values, confirmPassword: 'other' })).toEqual({ confirmPassword: 'equal' })
  })
})
