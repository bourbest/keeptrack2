import * as yup from 'yup'

// The old app's defaults for a new shortcut: data in each language, not interface text.
export const formShortcutSchema = yup.object({
  formTemplateId: yup.string().required().default(''),
  labels: yup.object({
    fr: yup.string().trim().required().default('Nouveau raccourci'),
    en: yup.string().trim().required().default('New shortcut'),
  }),
})

export type FormShortcutSchemaType = yup.InferType<typeof formShortcutSchema>
