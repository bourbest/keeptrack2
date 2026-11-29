import { describe, expect, it } from 'vitest'
import { clientPaths } from './client-paths'

describe('clientPaths', () => {
  it('builds the client routes', () => {
    expect(clientPaths.list()).toBe('/clients')
    expect(clientPaths.create()).toBe('/clients/new')
    expect(clientPaths.detail('c1')).toBe('/clients/c1')
    expect(clientPaths.edit('c1')).toBe('/clients/c1/edit')
    expect(clientPaths.notes('c1')).toBe('/clients/c1/notes')
    expect(clientPaths.documents('c1')).toBe('/clients/c1/documents')
    expect(clientPaths.files('c1')).toBe('/clients/c1/files')
    expect(clientPaths.print('c1')).toBe('/clients/c1/print')
  })
})
