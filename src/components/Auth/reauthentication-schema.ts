import * as yup from 'yup'

export const reauthenticationSchema = yup.object({
  password: yup.string().required().max(100).default(''),
})

export type ReauthenticationSchemaType = yup.InferType<typeof reauthenticationSchema>
