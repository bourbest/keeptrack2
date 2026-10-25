import type { Client } from '@src/types/client'
import { DOCUMENT_STATUSES, type DocumentStatus } from '@src/types/client-document'
import { isDateOnly, today, type DateOnly } from '@src/types/date-only'
import type { FormTemplate } from '@src/types/form-template'
import * as yup from 'yup'

/**
 * The document's own fields, next to the template's values. Status and date always exist: the status is "complete" for
 * a template without drafts, the date is today for a "creation date" template (the browser's day, not the server's UTC
 * day). The client is required only when the form chooses it (quick entry of a template linked to a client).
 */
export const getDocumentSchema = (template: FormTemplate, requiresClient = false) => {
  const client = yup.mixed<Client>().nullable().default(null)
  return yup.object({
    client: requiresClient ? client.required() : client,
    status: yup
      .mixed<DocumentStatus>()
      .oneOf(DOCUMENT_STATUSES)
      .required()
      .default(template.usesDraft ? 'draft' : 'complete'),
    documentDate: yup
      .mixed<DateOnly>((value): value is DateOnly => isDateOnly(value))
      .nullable()
      .required()
      .default(() => today()),
  })
}

export type DocumentSchemaType = yup.InferType<ReturnType<typeof getDocumentSchema>>
