import { describe, expect, it } from 'vitest'
import { documentPaths } from './document-paths'

describe('documentPaths', () => {
  it('builds the document routes', () => {
    expect(documentPaths.create('c1', 'f1')).toBe('/clients/c1/documents/new/f1')
    expect(documentPaths.detail('d1')).toBe('/documents/d1')
    expect(documentPaths.fill('f1')).toBe('/fill-form/f1')
  })
})
