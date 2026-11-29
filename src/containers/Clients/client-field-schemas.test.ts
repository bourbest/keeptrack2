import '@src/i18n/yup-locale'
import { toClient } from '@src/api/client-transform'
import { toFormTemplate } from '@src/api/form-template-transform'
import { clientFixtures } from '@src/api/fixtures/clients'
import { clientFormTemplate } from '@src/api/fixtures/form-templates'
import { getDefaultValues } from '@src/form-engine/template-defaults'
import { getTemplateSchema } from '@src/form-engine/template-schema'
import { describe, expect, it } from 'vitest'
import { clientFieldSchemas } from './client-field-schemas'

const isValidPhone = (value: string) => clientFieldSchemas['mainPhoneNumber.value'].isValidSync(value)
const isValidEmail = (value: string) => clientFieldSchemas.email.isValidSync(value)

describe('clientFieldSchemas', () => {
  it('accepts a phone number with optional dashes, a leading 1 and an extension', () => {
    for (const value of [
      '',
      '418-555-1234',
      '4185551234',
      '1-418-555-1234',
      '418-555-1234 poste 12',
      '4185551234 #3',
      '418-555-1234 ext 12',
      '418-555-1234 ext. 12',
      '4185551234#3',
      '14185551234',
    ])
      expect(isValidPhone(value), value).toBe(true)
    for (const value of [
      '555-1234',
      '418-555-12345',
      '118-555-1234',
      '(418) 555-1234',
      '418 555 1234',
      '418-555-1234 poste',
      'x418-555-1234',
      '418-555-1234 poste 12 x',
    ])
      expect(isValidPhone(value), value).toBe(false)
  })

  it('requires a dot in the email domain, empty being allowed', () => {
    for (const value of ['', 'a@b.ca', 'a@mail.b.ca', 'a@x.y.ca', 'jean.tremblay+kt@hotmail.com'])
      expect(isValidEmail(value), value).toBe(true)
    for (const value of ['a@b', 'a b@c.ca', 'a@b..ca', '@b.ca', 'a@b.ca!'])
      expect(isValidEmail(value), value).toBe(false)
  })

  it('reports a bad phone number or email with its i18n key', () => {
    const messageOf = (schema: { validateSync: (value: string) => unknown }, value: string) => {
      try {
        schema.validateSync(value)
      } catch (error) {
        return (error as { message: unknown }).message
      }
    }
    expect(messageOf(clientFieldSchemas['mainPhoneNumber.value'], '555')).toEqual({ key: 'validation.phone' })
    expect(messageOf(clientFieldSchemas.email, 'a@b')).toEqual({ key: 'validation.email' })
  })

  it('accepts the seed clients, so that a seeded file can be edited', () => {
    const template = toFormTemplate(clientFormTemplate)
    const schema = getTemplateSchema(template, clientFieldSchemas)
    for (const dto of clientFixtures) {
      const values = getDefaultValues(template, toClient(dto).values)
      expect(() => schema.validateSync({ values }, { abortEarly: false }), dto.id).not.toThrow()
    }
  })
})
