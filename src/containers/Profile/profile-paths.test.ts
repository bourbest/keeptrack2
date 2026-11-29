import { describe, expect, it } from 'vitest'
import { profilePaths } from './profile-paths'

describe('profilePaths', () => {
  it('builds the password route', () => {
    expect(profilePaths.password()).toBe('/profile/password')
  })
})
