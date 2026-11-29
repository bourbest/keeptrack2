import { describe, expect, it } from 'vitest'
import { dashboardPaths } from './dashboard-paths'

describe('dashboardPaths', () => {
  it('builds the home route', () => {
    expect(dashboardPaths.home()).toBe('/')
  })
})
