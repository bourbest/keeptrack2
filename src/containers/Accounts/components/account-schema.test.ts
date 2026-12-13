import '@src/i18n/yup-locale'
import { MIN_PASSWORD_LENGTH } from '@keeptrack/shared/passwords'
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

/** The password's error: its rule and its message. */
const passwordErrorOf = (input: object) => {
  try {
    getAccountSchema(true).validateSyncAt('password', input)
    return undefined
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    return { type: error.type, message: error.message as unknown }
  }
}

describe('account schema', () => {
  const values = {
    username: 'u',
    firstName: 'f',
    lastName: 'l',
    organismRole: 'r',
    password: 'secret-long',
    confirmPassword: 'secret-long',
    permissions: [],
  }

  it('requires the password on creation only', () => {
    const noPassword = { ...values, password: '', confirmPassword: '' }
    expect(errorsOf(true, noPassword)).toEqual({ password: ['validation.required'] })
    expect(errorsOf(false, noPassword)).toEqual({})
  })

  it('refuses a typed password shorter than MIN_PASSWORD_LENGTH, on creation and on edit', () => {
    const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1)
    const exact = 'a'.repeat(MIN_PASSWORD_LENGTH)
    for (const isNew of [true, false]) {
      expect(errorsOf(isNew, { ...values, password: short, confirmPassword: short })).toEqual({
        password: ['validation.minLength'],
      })
      expect(errorsOf(isNew, { ...values, password: exact, confirmPassword: exact })).toEqual({})
    }
  })

  it('names the length rule `min` and gives the minimum to the message', () => {
    const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1)
    expect(passwordErrorOf({ ...values, password: short, confirmPassword: short })).toEqual({
      type: 'min',
      message: { key: 'validation.minLength', values: { min: MIN_PASSWORD_LENGTH } },
    })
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
