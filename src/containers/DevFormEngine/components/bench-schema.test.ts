import '@src/i18n/yup-locale'
import { seedFormTemplates } from '@src/api/fixtures/form-templates'
import { toFormTemplate } from '@src/api/form-template-transform'
import { describe, expect, it } from 'vitest'
import { getBenchSchema } from './bench-schema'

const template = toFormTemplate(seedFormTemplates[0])

describe('getBenchSchema', () => {
  it('defaults the status to draft when the template uses drafts, complete otherwise', () => {
    expect(getBenchSchema({ ...template, usesDraft: true }).getDefault()).toEqual({ status: 'draft' })
    expect(getBenchSchema({ ...template, usesDraft: false }).getDefault()).toEqual({ status: 'complete' })
  })

  it('accepts the two statuses only', () => {
    const schema = getBenchSchema(template)
    expect(schema.isValidSync({ status: 'draft' })).toBe(true)
    expect(schema.isValidSync({ status: 'complete' })).toBe(true)
    expect(schema.isValidSync({ status: 'other' })).toBe(false)
  })
})
