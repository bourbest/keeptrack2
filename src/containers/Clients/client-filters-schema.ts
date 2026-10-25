import * as yup from 'yup'

/** The client list's state in the URL: `?search=…&archived=true&page=2`. */
export const clientFiltersSchema = yup.object({
  search: yup.string().default(''),
  archived: yup.boolean().default(false),
  page: yup.number().integer().min(1).default(1),
})

export type ClientFiltersSchemaType = yup.InferType<typeof clientFiltersSchema>
