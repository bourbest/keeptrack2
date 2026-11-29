import '@src/i18n/yup-locale'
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
  const values = { oldPassword: 'old', newPassword: 'new', confirmPassword: 'new' }

  it('requires the three fields', () => {
    expect(errorsOf(changePasswordSchema.getDefault())).toEqual({
      oldPassword: ['validation.required'],
      newPassword: ['validation.required'],
      confirmPassword: ['validation.required'],
    })
  })

  it('requires the confirmation to equal the new password, nothing more', () => {
    expect(errorsOf(values)).toEqual({})
    expect(errorsOf({ ...values, newPassword: 'old', confirmPassword: 'old' })).toEqual({})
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

  it('names the mismatch rule `equal`', () => {
    expect(typesOf({ ...values, confirmPassword: 'other' })).toEqual({ confirmPassword: 'equal' })
  })
})
