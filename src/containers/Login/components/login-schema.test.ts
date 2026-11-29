import '@src/i18n/yup-locale'
import { describe, expect, it } from 'vitest'
import { ValidationError } from 'yup'
import { loginSchema } from './login-schema'

/** The failing paths and their message keys, `{}` when valid. */
const errorsOf = (input: object): Record<string, string[]> => {
  try {
    loginSchema.validateSync(input, { abortEarly: false })
    return {}
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    const errors: Record<string, string[]> = {}
    for (const inner of error.inner)
      (errors[inner.path ?? ''] ??= []).push((inner.message as unknown as { key: string }).key)
    return errors
  }
}

describe('loginSchema', () => {
  it('starts with empty fields, both required', () => {
    expect(loginSchema.getDefault()).toEqual({ username: '', password: '' })
    expect(errorsOf(loginSchema.getDefault())).toEqual({
      username: ['validation.required'],
      password: ['validation.required'],
    })
  })

  it('trims the username, not the password', () => {
    expect(loginSchema.validateSync({ username: ' admin ', password: ' ok ' })).toEqual({
      username: 'admin',
      password: ' ok ',
    })
    expect(errorsOf({ username: '   ', password: 'ok' })).toEqual({ username: ['validation.required'] })
  })

  it('allows up to 100 characters', () => {
    expect(errorsOf({ username: 'a'.repeat(100), password: 'b'.repeat(100) })).toEqual({})
    expect(errorsOf({ username: 'a'.repeat(101), password: 'b'.repeat(101) })).toEqual({
      username: ['validation.maxLength'],
      password: ['validation.maxLength'],
    })
  })
})
