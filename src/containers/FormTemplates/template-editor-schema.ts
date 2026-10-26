import { isRichTextEmpty } from '@src/form-engine/rich-text-html'
import type { ValidationMessage } from '@src/i18n/yup-locale'
import type { ControlType, FormField, FormGrid, FormTemplate } from '@src/types/form-template'
import type { FieldErrors, FieldPath } from 'react-hook-form'
import * as yup from 'yup'

// The old server's template rules (`modules/form-templates/validate.js`), plus the mock's: labels required on rich
// text too, and numbers checked on every type.

/** What the editor's form holds; the rest of the template (id, flags, passthrough) is merged back on save. */
export type TemplateEditorValues = Pick<
  FormTemplate,
  'name' | 'clientLink' | 'usesDraft' | 'documentDate' | 'documentDateLabels' | 'grids'
>

/** A form path built from a node's path (`grids.0.fields.2` + `.choices`), which the union of field types hides. */
export const editorPath = (path: string) => path as FieldPath<TemplateEditorValues>

const REQUIRED = { key: 'validation.required' } satisfies ValidationMessage

const LABELED_TYPES = new Set<ControlType>([
  'input',
  'checkbox',
  'textarea',
  'rich-text',
  'radio-list',
  'checkbox-list',
  'combobox',
  'date',
  'title',
  'paragraph',
])

const requiredText = () => yup.string().trim().required().default('')

/** A paragraph's labels are rich text: `<p></p>` is empty. */
const requiredRichText = () =>
  yup
    .string()
    .default('')
    .test('required', REQUIRED, (value) => !isRichTextEmpty(value))

const labelsSchema = (controlType: ControlType) => {
  if (controlType === 'paragraph') return yup.object({ fr: requiredRichText(), en: requiredRichText() })
  if (LABELED_TYPES.has(controlType)) return yup.object({ fr: requiredText(), en: requiredText() })
  return yup.object({ fr: yup.string().default(''), en: yup.string().default('') })
}

/** An optional whole number; an emptied number field gives `null`. */
const optionalInteger = (min: number, max?: number) => {
  const schema = yup
    .number()
    .nullable()
    .default(null)
    .transform((value: number, original: unknown) => (original === '' ? null : value))
    .integer()
    .min(min)
  return max === undefined ? schema : schema.max(max)
}

const duplicate = (values: string[]) => values.findIndex((value, index) => values.indexOf(value) !== index)

const choicesSchema = yup
  .array(
    yup.object({
      id: yup.string().trim().required(),
      labels: yup.object({ fr: requiredText(), en: requiredText() }),
      isArchived: yup.boolean().default(false),
    }),
  )
  .default([])
  // Archived ones count: they stay in the old documents.
  .min(2, { key: 'formTemplates.errors.minChoices' } satisfies ValidationMessage)
  .test('unique', function (choices) {
    if (!choices) return true
    const checks = [
      { key: 'labels.fr', values: choices.map((choice) => choice.labels.fr.trim()), error: 'duplicateFr' },
      { key: 'labels.en', values: choices.map((choice) => choice.labels.en.trim()), error: 'duplicateEn' },
      { key: 'id', values: choices.map((choice) => choice.id.trim()), error: 'duplicateId' },
    ]
    for (const { key, values, error } of checks) {
      const index = duplicate(values)
      if (index >= 0) {
        return this.createError({
          path: `${this.path}[${index}].${key}`,
          message: { key: `formTemplates.errors.${error}` } satisfies ValidationMessage,
        })
      }
    }
    return true
  })

const dateBound = () => yup.string().nullable().default(null)

const fieldSchemas: Record<ControlType, yup.AnyObjectSchema> = {
  input: yup.object({ maxLength: optionalInteger(1, 4096) }),
  textarea: yup.object({ maxLength: optionalInteger(1, 4096), minHeight: optionalInteger(100, 1024) }),
  'rich-text': yup.object({ minHeight: optionalInteger(100, 1024) }),
  checkbox: yup.object({}),
  'checkbox-list': yup.object({ choices: choicesSchema }),
  'radio-list': yup.object({ choices: choicesSchema }),
  combobox: yup.object({ choices: choicesSchema }),
  date: yup.object({
    minValue: dateBound(),
    maxValue: dateBound().test(
      'afterMin',
      { key: 'formTemplates.errors.maxBeforeMin' } satisfies ValidationMessage,
      function (value) {
        const min = (this.parent as { minValue?: string | null }).minValue
        return !value || !min || value >= min
      },
    ),
  }),
  title: yup.object({ headerLevel: yup.number().integer().min(1).max(4).default(1) }),
  paragraph: yup.object({}),
  address: yup.object({}),
  table: yup.object({
    columns: yup.array(yup.object({ label: yup.string().default(''), width: optionalInteger(1) })).default([]),
    lines: yup.array(yup.object({ label: yup.string().default('') })).default([]),
  }),
}

const fieldSchema = yup.lazy((field: FormField) =>
  fieldSchemas[field.controlType].shape({ labels: labelsSchema(field.controlType) }),
)

const gridSchema = yup.object({
  columnCount: yup.number().integer().min(1).max(4).required().default(1),
  fields: yup.array(fieldSchema).default([]),
})

/** The whole template being edited: properties and every section and field. */
export const templateEditorSchema = yup.object({
  name: requiredText(),
  clientLink: yup.string().oneOf(['none', 'mandatory']).required().default('mandatory'),
  usesDraft: yup.boolean().default(false),
  documentDate: yup.string().oneOf(['creation', 'entered']).required().default('entered'),
  documentDateLabels: yup.object({ fr: requiredText(), en: requiredText() }),
  grids: yup.array(gridSchema).default([]),
}) as unknown as yup.ObjectSchema<TemplateEditorValues>

/** Ids of the sections and fields that have an error. */
export const nodeIdsInError = (errors: FieldErrors<TemplateEditorValues>, grids: readonly FormGrid[]) => {
  const ids = new Set<string>()
  grids.forEach((grid, gridIndex) => {
    const gridErrors = errors.grids?.[gridIndex]
    if (!gridErrors) return
    if (gridErrors.columnCount) ids.add(grid.id)
    grid.fields.forEach((field, fieldIndex) => {
      if (gridErrors.fields?.[fieldIndex]) ids.add(field.id)
    })
  })
  return ids
}

/** True when the Properties tab has an error. */
export const hasPropertyErrors = (errors: FieldErrors<TemplateEditorValues>) =>
  !!(errors.clientLink ?? errors.usesDraft ?? errors.documentDate ?? errors.documentDateLabels)
