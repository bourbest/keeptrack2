import type { InferSubmit } from '@ds/core/yup'
import * as yup from '@ds/core/yup'

export const loginSchema = yup.object({
  username: yup.text().required().max(100),
  password: yup.text().required().max(100),
})

export type LoginSchemaType = InferSubmit<typeof loginSchema>
