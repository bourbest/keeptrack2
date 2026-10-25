import type { DateOnly } from './date-only'

/** Parameters of the Excel report of a template's documents. Both bounds are included. */
export interface ReportParameters {
  formTemplateId: string
  fromDate: DateOnly
  toDate: DateOnly
  excludeIncompleteDocuments: boolean
}
