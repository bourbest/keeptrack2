import { isDateOnly, type DateOnly } from '@src/types/date-only'
import * as yup from 'yup'

/** The name and day of each file being sent or changed; `key` ties a row to its file. */
export const filesSchema = yup.object({
  files: yup
    .array(
      yup.object({
        key: yup.string().required().default(''),
        name: yup.string().trim().required().max(255).default(''),
        documentDate: yup
          .mixed<DateOnly>((value): value is DateOnly => isDateOnly(value))
          .nullable()
          .required()
          .default(null),
      }),
    )
    .required()
    .default([]),
})

export type FilesSchemaType = yup.InferType<typeof filesSchema>
export type FileRowValues = FilesSchemaType['files'][number]
