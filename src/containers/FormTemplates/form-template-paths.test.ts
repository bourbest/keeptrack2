import { describe, expect, it } from 'vitest'
import { formTemplatePaths } from './form-template-paths'

describe('formTemplatePaths', () => {
  it('builds the form template routes', () => {
    expect(formTemplatePaths.list()).toBe('/form-templates')
    expect(formTemplatePaths.create()).toBe('/form-templates/new')
    expect(formTemplatePaths.detail('t1')).toBe('/form-templates/t1')
  })
})
