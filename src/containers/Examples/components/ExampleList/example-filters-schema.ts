import type { InferSubmit } from '@ds/core/yup'
import * as yup from '@ds/core/yup'

const SEARCH_TERM_MAX_LENGTH = 100

export const exampleFiltersSchema = yup.object({
  searchTerm: yup.text().max(SEARCH_TERM_MAX_LENGTH),
})

export type ExampleFiltersSchemaType = InferSubmit<typeof exampleFiltersSchema>
