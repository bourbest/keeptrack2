import { describe, expect, it } from 'vitest'
import { devFormEnginePaths } from './dev-form-engine-paths'

describe('devFormEnginePaths', () => {
  it('builds the bench route', () => {
    expect(devFormEnginePaths.bench()).toBe('/dev/form-engine')
  })
})
