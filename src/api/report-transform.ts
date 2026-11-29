import { isHttpError } from '@src/errors/http-error'
import { TranslatedError } from '@src/errors/translated-error'
import { dateOnlyToEndOfDayIso, dateOnlyToIso } from '@src/types/date-only'
import type { ReportParameters } from '@src/types/report'

// The old server compares `documentDate <= toDate` on timestamps: the end of the last day keeps it in the period.
export const toReportQuery = ({ formTemplateId, fromDate, toDate, excludeIncompleteDocuments }: ReportParameters) => ({
  formTemplateId,
  fromDate: dateOnlyToIso(fromDate),
  toDate: dateOnlyToEndOfDayIso(toDate),
  excludeIncompleteDocuments,
})

/**
 * What a failed generation throws. The old server's 400 is `parseFilters`' "Invalid filters parameters", in English; a
 * 404 (no such template) stays.
 */
export const toReportError = (error: unknown): unknown =>
  isHttpError(error) && error.status === 400 ? new TranslatedError('reports.errors.invalidParameters') : error
