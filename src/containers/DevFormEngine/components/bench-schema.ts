import { DOCUMENT_STATUSES, type DocumentStatus } from '@src/types/client-document'
import type { FormTemplate } from '@src/types/form-template'
import * as yup from 'yup'

/** A field of the consumer, outside the template: the document status, as steps 5 and 6 will add it. */
export const getBenchSchema = (template: FormTemplate) =>
  yup.object({
    status: yup
      .mixed<DocumentStatus>()
      .oneOf(DOCUMENT_STATUSES)
      .required()
      .default(template.usesDraft ? 'draft' : 'complete'),
  })

export type BenchSchemaType = yup.InferType<ReturnType<typeof getBenchSchema>>
