import '@src/i18n/yup-locale'
import type { Account, BlockedFile } from '@src/types/account'
import { describe, expect, it } from 'vitest'
import { ValidationError } from 'yup'
import { getBlockedClientIds, getSelectableAccountIds, isPermissionLocked } from './account-rules'
import { getAccountSchema } from './components/account-schema'

const values = {
  username: 'cbelanger',
  firstName: 'Claire',
  lastName: 'Bélanger',
  organismRole: 'INTER',
  password: '',
  confirmPassword: '',
  permissions: ['clientFiles.access'],
}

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
  it('starts a new account form from empty values', () => {
    const empty = {
      username: '',
      firstName: '',
      lastName: '',
      organismRole: '',
      password: '',
      confirmPassword: '',
      permissions: [],
    }
    expect(getAccountSchema(true).getDefault()).toEqual(empty)
    expect(getAccountSchema(false).getDefault()).toEqual(empty)
  })

  it('requires the password and its confirmation on creation', () => {
    expect(errorsOf(true, values)).toEqual({ password: ['validation.required'] })
    expect(errorsOf(true, { ...values, password: 'secret-long' })).toEqual({ confirmPassword: ['validation.required'] })
    expect(errorsOf(true, { ...values, password: 'secret-long', confirmPassword: 'secret-long' })).toEqual({})
  })

  it('leaves the password optional on edit, its confirmation required and equal once typed', () => {
    expect(errorsOf(false, values)).toEqual({})
    expect(errorsOf(false, { ...values, password: 'secret-long' })).toEqual({
      confirmPassword: ['validation.required'],
    })
    expect(errorsOf(false, { ...values, password: 'secret-long', confirmPassword: 'other' })).toEqual({
      confirmPassword: ['validation.passwordMismatch'],
    })
  })

  it('stays quiet about the confirmation while the password is empty', () => {
    expect(errorsOf(false, { ...values, confirmPassword: 'secret-long' })).toEqual({})
  })

  it('requires the names, the username and the organism role', () => {
    expect(errorsOf(false, { ...values, username: ' ', firstName: '', lastName: '', organismRole: '' })).toEqual({
      username: ['validation.required'],
      firstName: ['validation.required'],
      lastName: ['validation.required'],
      organismRole: ['validation.required'],
    })
  })
})

describe('account rules', () => {
  const account = (id: string) => ({ id }) as Account

  it('never offers the signed-in user for archiving', () => {
    expect(getSelectableAccountIds([account('a'), account('me'), account('b')], 'me')).toEqual(['a', 'b'])
  })

  it('locks only the own accounts management right', () => {
    expect(isPermissionLocked('accounts.manage', 'me', 'me')).toBe(true)
    expect(isPermissionLocked('accounts.manage', 'other', 'me')).toBe(false)
    expect(isPermissionLocked('accounts.manage', undefined, 'me')).toBe(false)
    expect(isPermissionLocked('reports.generate', 'me', 'me')).toBe(false)
  })

  it('lists the files already blocked, deleted ones included', () => {
    const blocked = [
      { id: '1', userId: 'u', clientId: 'c1', client: null },
      { id: '2', userId: 'u', clientId: 'c2', client: null },
    ] satisfies BlockedFile[]
    expect(getBlockedClientIds(blocked)).toEqual(new Set(['c1', 'c2']))
  })
})
