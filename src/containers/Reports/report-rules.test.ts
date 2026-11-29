import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import '@src/i18n/yup-locale'
import type { FormTemplate } from '@src/types/form-template'
import { describe, expect, it } from 'vitest'
import { ValidationError, type AnyObjectSchema } from 'yup'
import { currentYearPeriod, reportSchema } from './components/report-schema'
import { reportTemplates } from './report-templates'

/** The failing paths and their message keys, `{}` when valid. */
const errorsOf = (schema: AnyObjectSchema, input: object): Record<string, string[]> => {
  try {
    schema.validateSync(input, { abortEarly: false })
    return {}
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    const errors: Record<string, string[]> = {}
    for (const inner of error.inner)
      (errors[inner.path ?? ''] ??= []).push((inner.message as unknown as { key: string }).key)
    return errors
  }
}

describe('report schema', () => {
  const values = {
    formTemplateId: 't1',
    fromDate: '2026-01-01',
    toDate: '2026-12-31',
    excludeIncompleteDocuments: false,
  }

  it('defaults to the current calendar year, drafts included', () => {
    expect(reportSchema.getDefault()).toEqual({
      formTemplateId: '',
      ...currentYearPeriod(),
      excludeIncompleteDocuments: false,
    })
  })

  it('requires the template and both days', () => {
    expect(errorsOf(reportSchema, { ...values, formTemplateId: '', fromDate: null, toDate: null })).toEqual({
      formTemplateId: ['validation.required'],
      fromDate: ['validation.required'],
      toDate: ['validation.required'],
    })
  })

  it('compares the days only when both are set', () => {
    expect(errorsOf(reportSchema, { ...values, fromDate: null })).toEqual({ fromDate: ['validation.required'] })
    expect(errorsOf(reportSchema, { ...values, toDate: null })).toEqual({ toDate: ['validation.required'] })
  })

  it('accepts a single day, refuses an end before the start', () => {
    expect(errorsOf(reportSchema, { ...values, toDate: '2026-01-01' })).toEqual({})
    expect(errorsOf(reportSchema, { ...values, toDate: '2025-12-31' })).toEqual({
      toDate: ['reports.errors.toBeforeFrom'],
    })
  })
})

describe('report schema rule names', () => {
  it('names the period rule `after-from`', () => {
    const types = () => {
      try {
        reportSchema.validateSync(
          { formTemplateId: 't1', fromDate: '2026-01-01', toDate: '2025-12-31', excludeIncompleteDocuments: false },
          { abortEarly: false },
        )
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error
        return error.inner.map((inner) => inner.type)
      }
    }
    expect(types()).toEqual(['after-from'])
  })
})

describe('currentYearPeriod', () => {
  it('spans the local calendar year, even on its last evening', () => {
    expect(currentYearPeriod(new Date(2026, 11, 31, 23, 30))).toEqual({ fromDate: '2026-01-01', toDate: '2026-12-31' })
    expect(currentYearPeriod(new Date(2027, 0, 1, 0, 15))).toEqual({ fromDate: '2027-01-01', toDate: '2027-12-31' })
  })
})

describe('reportTemplates', () => {
  const template = (id: string, name: string, isArchived = false) => ({ id, name, isArchived }) as FormTemplate

  it('offers the active templates but the client file, sorted by name', () => {
    const templates = [
      template('b', 'Suivi'),
      template(CLIENT_FORM_ID, 'Participant'),
      template('c', 'Accueil', true),
      template('d', 'évaluation'),
      template('a', 'Appel'),
    ]
    expect(reportTemplates(templates, 'fr').map((t) => t.name)).toEqual(['Appel', 'évaluation', 'Suivi'])
  })
})
