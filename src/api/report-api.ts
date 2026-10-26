import { isHttpError } from '@src/errors/http-error'
import { TranslatedError } from '@src/errors/translated-error'
import { dateOnlyToEndOfDayIso, dateOnlyToIso } from '@src/types/date-only'
import type { ReportParameters } from '@src/types/report'
import { useMutation } from '@tanstack/react-query'
import { downloadBlob } from './download-blob'
import { http } from './http'

interface GenerateReportVariables extends ReportParameters {
  /** The template's name: the file's name when the server gives none. */
  templateName: string
}

// The old server compares `documentDate <= toDate` on timestamps: the end of the last day keeps it in the period.
const generateReport = async ({
  formTemplateId,
  fromDate,
  toDate,
  excludeIncompleteDocuments,
  templateName,
}: GenerateReportVariables) => {
  try {
    const file = await http.getBlob('/reports/generate', {
      query: {
        formTemplateId,
        fromDate: dateOnlyToIso(fromDate),
        toDate: dateOnlyToEndOfDayIso(toDate),
        excludeIncompleteDocuments,
      },
    })
    downloadBlob(file, `${templateName}.xlsx`)
  } catch (error) {
    // The old server's 400 is `parseFilters`' "Invalid filters parameters", in English; a 404 (no such template) stays.
    if (isHttpError(error) && error.status === 400) throw new TranslatedError('reports.errors.invalidParameters')
    throw error
  }
}

/** Downloads the spreadsheet of a template's documents dated in the period. */
export const useGenerateReport = () => useMutation({ mutationFn: generateReport, meta: { inlineError: true } })
