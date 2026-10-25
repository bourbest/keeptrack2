import * as yup from 'yup'

export const loginSchema = yup.object({
  username: yup.string().trim().required().max(100).default(''),
  password: yup.string().required().max(100).default(''),
})

export type LoginSchemaType = yup.InferType<typeof loginSchema>
