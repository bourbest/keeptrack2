import '@src/i18n/yup-locale'
import { describe, expect, it } from 'vitest'
import { ValidationError } from 'yup'
import { changePasswordSchema } from './components/change-password-schema'

/** The failing paths and their message keys, `{}` when valid. */
const errorsOf = (input: object): Record<string, string> => {
  try {
    changePasswordSchema.validateSync(input, { abortEarly: false })
    return {}
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    return Object.fromEntries(
      error.inner.map((inner): [string, string] => [
        inner.path ?? '',
        (inner.message as unknown as { key: string }).key,
      ]),
    )
  }
}

describe('change password schema', () => {
  const values = { oldPassword: 'old', newPassword: 'new', confirmPassword: 'new' }

  it('requires the three fields', () => {
    expect(errorsOf(changePasswordSchema.getDefault())).toEqual({
      oldPassword: 'validation.required',
      newPassword: 'validation.required',
      confirmPassword: 'validation.required',
    })
  })

  it('requires the confirmation to equal the new password, nothing more', () => {
    expect(errorsOf(values)).toEqual({})
    expect(errorsOf({ ...values, newPassword: 'old', confirmPassword: 'old' })).toEqual({})
    expect(errorsOf({ ...values, confirmPassword: 'other' })).toEqual({
      confirmPassword: 'validation.passwordMismatch',
    })
  })
})
