import { describe, expect, it } from 'vitest'
import { purgePaths } from './purge-paths'

describe('purgePaths', () => {
  it('builds the purge route', () => {
    expect(purgePaths.purge()).toBe('/purge')
  })
})
