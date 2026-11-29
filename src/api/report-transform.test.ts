import { describe, expect, it } from 'vitest'
import { HttpError } from '@src/errors/http-error'
import { TranslatedError } from '@src/errors/translated-error'
import { parseDateOnly } from '@src/types/date-only'
import { toReportError, toReportQuery } from './report-transform'

describe('report query', () => {
  it('sends the period as UTC days, the last one up to its end', () => {
    expect(
      toReportQuery({
        formTemplateId: 'ft1',
        fromDate: parseDateOnly('2024-01-01'),
        toDate: parseDateOnly('2024-01-31'),
        excludeIncompleteDocuments: true,
      }),
    ).toEqual({
      formTemplateId: 'ft1',
      fromDate: '2024-01-01T00:00:00.000Z',
      toDate: '2024-01-31T23:59:59.999Z',
      excludeIncompleteDocuments: true,
    })
  })
})

describe('report error', () => {
  it('translates the 400 of invalid filters', () => {
    const error = toReportError(new HttpError('Invalid filters parameters', 400))
    expect(error).toBeInstanceOf(TranslatedError)
    expect((error as TranslatedError).key).toBe('reports.errors.invalidParameters')
  })

  it('keeps any other error', () => {
    const notFound = new HttpError('Not found', 404)
    expect(toReportError(notFound)).toBe(notFound)
    const failure = new Error('boom')
    expect(toReportError(failure)).toBe(failure)
    const bare = { status: 400 }
    expect(toReportError(bare)).toBe(bare)
  })
})
