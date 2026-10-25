import { dateOnlyToEndOfDayIso, dateOnlyToIso } from '@src/types/date-only'
import type { ReportParameters } from '@src/types/report'
import { useMutation } from '@tanstack/react-query'
import { downloadBlob } from './download-blob'
import { http } from './http'

// The old server compares `documentDate <= toDate` on timestamps: the end of the last day keeps it in the period.
const generateReport = async ({ formTemplateId, fromDate, toDate, excludeIncompleteDocuments }: ReportParameters) =>
  downloadBlob(
    await http.getBlob('/reports/generate', {
      query: {
        formTemplateId,
        fromDate: dateOnlyToIso(fromDate),
        toDate: dateOnlyToEndOfDayIso(toDate),
        excludeIncompleteDocuments,
      },
    }),
    'report.xlsx',
  )

/** Downloads the spreadsheet of a template's documents dated in the period. */
export const useGenerateReport = () => useMutation({ mutationFn: generateReport, meta: { inlineError: true } })
