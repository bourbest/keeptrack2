import '@src/i18n/yup-locale'
import { toClient } from '@src/api/client-transform'
import { toFormTemplate } from '@src/api/form-template-transform'
import { clientFixtures, legacyClientFixtures } from '@src/api/fixtures/clients'
import { clientFormTemplate } from '@src/api/fixtures/form-templates'
import { getDefaultValues } from '@src/form-engine/template-defaults'
import { getTemplateSchema } from '@src/form-engine/template-schema'
import type { FieldValues } from '@src/types/field-value'
import { set } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { ValidationError } from 'yup'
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

  describe('on a legacy client file', () => {
    const template = toFormTemplate(clientFormTemplate)
    /** Errors by path, with their i18n key, of `edit` applied to the form's values of `dto`. */
    const errorsOf = (dto: (typeof legacyClientFixtures)[number], edit: (values: FieldValues) => void = () => {}) => {
      const stored = toClient(dto).values
      const values = getDefaultValues(template, stored)
      edit(values)
      try {
        getTemplateSchema(template, clientFieldSchemas, stored).validateSync({ values }, { abortEarly: false })
        return {}
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error
        return Object.fromEntries(
          error.inner.map((inner) => [inner.path ?? '', (inner.message as unknown as { key: string }).key]),
        )
      }
    }

    it('reads the missing keys and a null choice as empty', () => {
      const values = getDefaultValues(template, toClient(legacyClientFixtures[0]).values)
      expect(values).toMatchObject({ pronoun: '', originId: '', notes: '', birthDate: '1984-03-10' })
      expect(getDefaultValues(template, toClient(legacyClientFixtures[2]).values).mainPhoneNumber).toEqual({
        value: '1-418-555-0163',
        messageOption: '',
      })
    })

    it('refuses the missing pronoun only: the stored free values stay, as the old app had no format rule', () => {
      for (const dto of legacyClientFixtures)
        expect(errorsOf(dto), dto.id).toEqual({ 'values.pronoun': 'validation.required' })
      for (const dto of legacyClientFixtures)
        expect(
          errorsOf(dto, (values) => (values.pronoun = '1')),
          dto.id,
        ).toEqual({})
    })

    it('checks the format of a changed value', () => {
      const [dashes, freeText] = legacyClientFixtures
      expect(
        errorsOf(freeText, (values) => {
          values.pronoun = '1'
          values.email = 'jf@exemple'
          set(values, 'mainPhoneNumber.value', '418 555-0143 cell')
          set(values, 'address.postalCode', 'g1r')
        }),
      ).toEqual({
        'values.email': 'validation.email',
        'values.mainPhoneNumber.value': 'validation.phone',
        'values.address.postalCode': 'validation.postalCode',
      })
      expect(
        errorsOf(dashes, (values) => {
          values.pronoun = '2'
          values.email = 'a b@c.ca'
          set(values, 'alternatePhoneNumber.value', 'Travail')
          set(values, 'address.postalCode', '--')
        }),
      ).toEqual({
        'values.email': 'validation.email',
        'values.alternatePhoneNumber.value': 'validation.phone',
        'values.address.postalCode': 'validation.postalCode',
      })
    })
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
