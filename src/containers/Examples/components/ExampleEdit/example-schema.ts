import type { InferSubmit } from '@ds/core/yup'
import * as yup from '@ds/core/yup'
import { EProvince } from '@src/types/example'

export const exampleSchema = yup.object({
  firstName: yup.text().required().max(50),
  lastName: yup.text().required().max(50),
  email: yup.text().required().email().max(100),
  phone: yup.text().required().validCanadianPhone(),
  address: yup.text().required().max(100),
  city: yup.text().required().max(50),
  province: yup.mixed<EProvince>().oneOf(Object.values(EProvince)).required(),
  postalCode: yup.text().required().validCanadianPostalCode(),
})

export type ExampleSchemaType = InferSubmit<typeof exampleSchema>
