import type { ReportParameters } from '@src/types/report'
import { useMutation } from '@tanstack/react-query'
import { downloadBlob } from './download-blob'
import { http } from './http'
import { toReportError, toReportQuery } from './report-transform'

interface GenerateReportVariables extends ReportParameters {
  /** The template's name: the file's name when the server gives none. */
  templateName: string
}

const generateReport = async ({ templateName, ...parameters }: GenerateReportVariables) => {
  try {
    const file = await http.getBlob('/reports/generate', { query: toReportQuery(parameters) })
    downloadBlob(file, `${templateName}.xlsx`)
  } catch (error) {
    throw toReportError(error)
  }
}

/** Downloads the spreadsheet of a template's documents dated in the period. */
export const useGenerateReport = () => useMutation({ mutationFn: generateReport, meta: { inlineError: true } })
