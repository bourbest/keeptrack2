import * as yup from 'yup'

/** The template list's state in the URL: `?search=…&archived=true&page=2`. */
export const formTemplateFiltersSchema = yup.object({
  search: yup.string().default(''),
  archived: yup.boolean().default(false),
  page: yup.number().integer().min(1).default(1),
})

export type FormTemplateFiltersSchemaType = yup.InferType<typeof formTemplateFiltersSchema>
