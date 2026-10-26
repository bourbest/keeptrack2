import type { Client } from '@src/types/client'
import * as yup from 'yup'

/** The file to block. */
export const blockFileSchema = yup.object({
  client: yup.mixed<Client>().nullable().required().default(null),
})

export type BlockFileSchemaType = yup.InferType<typeof blockFileSchema>
