import * as yup from 'yup'

/** An empty URL removes the link. The editor's link extension accepts these protocols only. */
export const linkSchema = yup.object({
  url: yup
    .string()
    .trim()
    .matches(/^(https?:\/\/|mailto:)\S+$/i, { message: { key: 'validation.url' }, excludeEmptyString: true })
    .default(''),
})

export type LinkSchemaType = yup.InferType<typeof linkSchema>
