import { describe, expect, it } from 'vitest'
import { accountPaths } from './account-paths'

describe('accountPaths', () => {
  it('builds the account routes', () => {
    expect(accountPaths.list()).toBe('/accounts')
    expect(accountPaths.create()).toBe('/accounts/new')
    expect(accountPaths.edit('a1')).toBe('/accounts/a1')
    expect(accountPaths.blockedFiles('a1')).toBe('/accounts/a1/blocked-files')
  })
})
