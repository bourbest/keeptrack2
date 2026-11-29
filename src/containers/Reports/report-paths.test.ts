import { describe, expect, it } from 'vitest'
import { reportPaths } from './report-paths'

describe('reportPaths', () => {
  it('builds the report route', () => {
    expect(reportPaths.generate()).toBe('/reports')
  })
})
