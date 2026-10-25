import type { Client } from '@src/types/client'
import * as yup from 'yup'

/** The file to link to. */
export const clientLinkSchema = yup.object({
  client: yup.mixed<Client>().nullable().required().default(null),
})

export type ClientLinkSchemaType = yup.InferType<typeof clientLinkSchema>
