import { yupResolver } from '@hookform/resolvers/yup'
import { Button, Stack } from '@mui/material'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import { TranslatedFieldError } from '@src/errors/translated-field-error'
import type { ValidationMessage } from '@src/i18n/yup-locale'
import { showSnackbar } from '@src/providers/snackbar'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import {
  useForm,
  type DefaultValues,
  type FieldErrors,
  type Mode,
  type Path,
  type UseFormReturn,
} from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import LeaveConfirmation from './LeaveConfirmation'
import type { AnyObjectSchema, InferType } from 'yup'

export interface FormContainerProps<TSchema extends AnyObjectSchema> {
  /** Memoize it when built by a factory: a new schema rebuilds the resolver. */
  schema: TSchema
  /** Defaults to the schema's `.default()` values; pass it for edit forms, from the loaded data. */
  defaultValues?: DefaultValues<InferType<TSchema>>
  /** When fields validate. Defaults to `onTouched`: on blur, then on every change. */
  mode?: Mode
  /** yup context, read by `.test()` / `.when()` through `ref('$name')`. */
  context?: object
  /**
   * Throw to keep the form open: the error is shown above the actions (see `describeError`), a `TranslatedFieldError`
   * on its field.
   */
  onSubmit: (values: InferType<TSchema>) => Promise<unknown> | void
  /** After a submit that failed validation: reveals an error the focus cannot reach (another tab, a hidden panel). */
  onInvalid?: (errors: FieldErrors<InferType<TSchema>>, form: UseFormReturn<InferType<TSchema>>) => void
  /** Defaults to "Save". */
  submitLabel?: string
  /** Toast after a successful submit. Defaults to "Changes saved"; `false` for none. */
  successMessage?: string | false
  /** Shows a Cancel button; it receives the form (`formState.isDirty` to confirm first). */
  onCancel?: (form: UseFormReturn<InferType<TSchema>>) => void
  /** Defaults to "Cancel". */
  cancelLabel?: string
  /** `id` of the <form>, for a submit button rendered elsewhere (`<Button type="submit" form={id}>`). */
  id?: string
  /** Renders no action row; pair with `id` to submit from outside. */
  hideActions?: boolean
  /** Asks before leaving the page with unsaved changes (edit pages; not for dialogs). */
  confirmLeave?: boolean
  /** Keeps the action row at the bottom of the viewport while the form is taller (pages; not for dialogs). */
  stickyActions?: boolean
  children: (form: UseFormReturn<InferType<TSchema>>) => ReactNode
}

/** react-hook-form + yup, with the submit error and success toast handled. */
const FormContainer = <TSchema extends AnyObjectSchema>({
  schema,
  defaultValues,
  mode = 'onTouched',
  context,
  onSubmit,
  onInvalid,
  submitLabel,
  successMessage,
  onCancel,
  cancelLabel,
  id,
  hideActions = false,
  confirmLeave = false,
  stickyActions = false,
  children,
}: FormContainerProps<TSchema>) => {
  const { t } = useTranslation()
  const [submitError, setSubmitError] = useState<unknown>()
  const resolver = useMemo(() => yupResolver(schema), [schema])
  const form = useForm<InferType<TSchema>>({
    defaultValues: defaultValues ?? (schema.getDefault() as DefaultValues<InferType<TSchema>>),
    mode,
    context,
    resolver,
  })
  // Read during render: react-hook-form only tracks the formState it sees read. A save navigates while submitting.
  const { isDirty, isSubmitting } = form.formState
  const shouldConfirmLeave = useCallback(() => isDirty && !isSubmitting, [isDirty, isSubmitting])

  const submit = form.handleSubmit(
    async (values) => {
      setSubmitError(undefined)
      try {
        await onSubmit(values)
      } catch (error) {
        if (error instanceof TranslatedFieldError && error.field in values) {
          // Carried as a `ValidationMessage`, like yup's messages: translated where the field shows it.
          const message = { key: error.key, values: error.values } satisfies ValidationMessage as unknown as string
          form.setError(error.field as Path<InferType<TSchema>>, { type: 'server', message }, { shouldFocus: true })
        } else {
          setSubmitError(error)
        }
        return
      }
      if (successMessage !== false) showSnackbar(successMessage ?? t('common.saved'))
    },
    (errors) => onInvalid?.(errors, form),
  )

  return (
    <form id={id} onSubmit={submit} noValidate>
      {confirmLeave && <LeaveConfirmation shouldConfirm={shouldConfirmLeave} />}
      <Stack spacing={2}>
        {children(form)}
        {submitError !== undefined && <ErrorAlert error={submitError} />}
        {!hideActions && (
          <Stack
            direction="row"
            spacing={1}
            sx={[
              { justifyContent: 'flex-end' },
              stickyActions && { position: 'sticky', bottom: 0, zIndex: 1, py: 2, bgcolor: 'background.default' },
            ]}
          >
            {onCancel && (
              <Button onClick={() => onCancel(form)} disabled={form.formState.isSubmitting}>
                {cancelLabel ?? t('common.cancel')}
              </Button>
            )}
            <Button type="submit" variant="contained" loading={form.formState.isSubmitting}>
              {submitLabel ?? t('common.save')}
            </Button>
          </Stack>
        )}
      </Stack>
    </form>
  )
}

export default FormContainer
