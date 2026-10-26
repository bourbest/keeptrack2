import * as yup from 'yup'

/** The account list's state in the URL: `?search=…&archived=true&page=2`. */
export const accountFiltersSchema = yup.object({
  search: yup.string().default(''),
  archived: yup.boolean().default(false),
  page: yup.number().integer().min(1).default(1),
})

export type AccountFiltersSchemaType = yup.InferType<typeof accountFiltersSchema>
