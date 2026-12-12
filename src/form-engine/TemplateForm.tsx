import FormContainer, { type FormContainerProps } from '@src/components/Form/FormContainer'
import type { FieldValues } from '@src/types/field-value'
import type { FormTemplate } from '@src/types/form-template'
import { useMemo, type ReactNode } from 'react'
import type { Control, UseFormReturn } from 'react-hook-form'
import type { AnyObjectSchema, AnySchema, InferType, ObjectSchema } from 'yup'
import { getDefaultValues } from './template-defaults'
import { getTemplateSchema, type TemplateFormValues } from './template-schema'
import TemplateFieldInput from './TemplateFieldInput'
import TemplateGrids from './TemplateGrids'

/** The form's values: the template's under `values`, the extra fields next to them. */
export type TemplateFormData<TExtraSchema extends AnyObjectSchema> = TemplateFormValues & InferType<TExtraSchema>

export type TemplateFormProps<TExtraSchema extends AnyObjectSchema> = Pick<
  FormContainerProps<AnyObjectSchema>,
  | 'mode'
  | 'submitLabel'
  | 'successMessage'
  | 'onCancel'
  | 'cancelLabel'
  | 'id'
  | 'hideActions'
  | 'confirmLeave'
  | 'stickyActions'
> & {
  template: FormTemplate
  /** Stored values, by field id; missing ones get their default. A stored value escapes the format rules. */
  values?: FieldValues
  /** Rules added to template fields, by field id (`email: string().email()`). A module constant, or memoized. */
  fieldSchemas?: Record<string, AnySchema>
  /** The consumer's own fields (status, document date, client), validated with the template's. Memoize it. */
  extraSchema?: TExtraSchema
  /** Values of the extra fields for an edit form; `extraSchema`'s defaults otherwise. */
  extraValues?: InferType<TExtraSchema>
  /** Renders the extra fields, above the template's. */
  renderExtra?: (form: UseFormReturn<TemplateFormData<TExtraSchema>>) => ReactNode
  onSubmit: (data: TemplateFormData<TExtraSchema>) => Promise<unknown> | void
}

/** A whole form generated from a template: schema, defaults and controls, inside a `FormContainer`. */
const TemplateForm = <TExtraSchema extends AnyObjectSchema = ObjectSchema<Record<never, never>>>({
  template,
  values,
  fieldSchemas,
  extraSchema,
  extraValues,
  renderExtra,
  onSubmit,
  ...containerProps
}: TemplateFormProps<TExtraSchema>) => {
  const schema = useMemo((): AnyObjectSchema => {
    const templateSchema = getTemplateSchema(template, fieldSchemas, values)
    return extraSchema ? templateSchema.concat(extraSchema) : templateSchema
  }, [template, fieldSchemas, values, extraSchema])
  const defaultValues = useMemo(
    (): TemplateFormData<TExtraSchema> => ({
      ...(extraValues ?? (extraSchema?.getDefault() as InferType<TExtraSchema> | undefined)),
      values: getDefaultValues(template, values),
    }),
    [template, values, extraSchema, extraValues],
  )

  return (
    <FormContainer
      {...containerProps}
      schema={schema}
      defaultValues={defaultValues}
      onSubmit={(data) => onSubmit(data as TemplateFormData<TExtraSchema>)}
    >
      {(form) => (
        <>
          {renderExtra?.(form as UseFormReturn<TemplateFormData<TExtraSchema>>)}
          <TemplateGrids
            template={template}
            renderField={(field) => (
              <TemplateFieldInput field={field} control={form.control as Control<TemplateFormValues>} />
            )}
          />
        </>
      )}
    </FormContainer>
  )
}

export default TemplateForm
