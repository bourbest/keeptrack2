import '@src/i18n/yup-locale'
import { describe, expect, it } from 'vitest'
import { ValidationError } from 'yup'
import { getAccountSchema } from './account-schema'

/** The failing paths and their message keys, `{}` when valid. */
const errorsOf = (isNew: boolean, input: object): Record<string, string[]> => {
  try {
    getAccountSchema(isNew).validateSync(input, { abortEarly: false })
    return {}
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    const errors: Record<string, string[]> = {}
    for (const inner of error.inner)
      (errors[inner.path ?? ''] ??= []).push((inner.message as unknown as { key: string }).key)
    return errors
  }
}

describe('account schema', () => {
  const values = {
    username: 'u',
    firstName: 'f',
    lastName: 'l',
    organismRole: 'r',
    password: 'pw',
    confirmPassword: 'pw',
    permissions: [],
  }

  it('requires the password on creation only', () => {
    const noPassword = { ...values, password: '', confirmPassword: '' }
    expect(errorsOf(true, noPassword)).toEqual({ password: ['validation.required'] })
    expect(errorsOf(false, noPassword)).toEqual({})
  })

  it('requires the confirmation to equal the password once typed', () => {
    expect(errorsOf(true, values)).toEqual({})
    expect(errorsOf(true, { ...values, confirmPassword: 'other' })).toEqual({
      confirmPassword: ['validation.passwordMismatch'],
    })
    expect(errorsOf(false, { ...values, confirmPassword: '' })).toEqual({
      confirmPassword: ['validation.required'],
    })
  })
})
