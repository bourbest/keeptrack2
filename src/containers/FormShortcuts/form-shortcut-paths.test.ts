import { describe, expect, it } from 'vitest'
import { formShortcutPaths } from './form-shortcut-paths'

describe('formShortcutPaths', () => {
  it('builds the form shortcut routes', () => {
    expect(formShortcutPaths.list()).toBe('/form-shortcuts')
    expect(formShortcutPaths.create()).toBe('/form-shortcuts/new')
    expect(formShortcutPaths.edit('s1')).toBe('/form-shortcuts/s1')
  })
})
