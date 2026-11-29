import { describe, expect, it } from 'vitest'
import { loginPaths } from './login-paths'

describe('loginPaths', () => {
  it('builds the login route', () => {
    expect(loginPaths.login()).toBe('/login')
  })
})
