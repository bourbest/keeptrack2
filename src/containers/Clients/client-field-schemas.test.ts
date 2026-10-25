import '@src/i18n/yup-locale'
import { toClient } from '@src/api/client-api'
import { toFormTemplate } from '@src/api/form-template-api'
import { clientFormTemplate } from '@src/api/mock/seed/form-templates'
import { createSeed } from '@src/api/mock/seed/seed'
import { getDefaultValues } from '@src/form-engine/template-defaults'
import { getTemplateSchema } from '@src/form-engine/template-schema'
import { describe, expect, it } from 'vitest'
import { clientFieldSchemas } from './client-field-schemas'

const isValidPhone = (value: string) => clientFieldSchemas['mainPhoneNumber.value'].isValidSync(value)
const isValidEmail = (value: string) => clientFieldSchemas.email.isValidSync(value)

describe('clientFieldSchemas', () => {
  it('accepts a phone number with optional dashes, a leading 1 and an extension', () => {
    for (const value of ['', '418-555-1234', '4185551234', '1-418-555-1234', '418-555-1234 poste 12', '4185551234 #3'])
      expect(isValidPhone(value), value).toBe(true)
    for (const value of [
      '555-1234',
      '418-555-12345',
      '118-555-1234',
      '(418) 555-1234',
      '418 555 1234',
      '418-555-1234 poste',
    ])
      expect(isValidPhone(value), value).toBe(false)
  })

  it('requires a dot in the email domain, empty being allowed', () => {
    for (const value of ['', 'a@b.ca', 'jean.tremblay+kt@hotmail.com']) expect(isValidEmail(value), value).toBe(true)
    for (const value of ['a@b', 'a b@c.ca', 'a@b..ca', '@b.ca']) expect(isValidEmail(value), value).toBe(false)
  })

  it('accepts every seeded client, so the mock files can be edited', () => {
    const template = toFormTemplate(clientFormTemplate)
    const schema = getTemplateSchema(template, clientFieldSchemas)
    for (const dto of createSeed(new Date('2026-10-25T12:00:00.000Z')).clients) {
      const values = getDefaultValues(template, toClient(dto).values)
      expect(() => schema.validateSync({ values }, { abortEarly: false }), dto.id).not.toThrow()
    }
  })
})
