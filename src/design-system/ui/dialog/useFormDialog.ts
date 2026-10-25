import { useCallback, useMemo } from 'react'
import { FieldValues } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import {
  FormDialogHandle,
  FormDialogOptions,
  InternalDialogOptions,
  OpenInput,
} from './types'
import { useDialogInstance } from './useDialog'

/**
 * `useDialog` + an instance-scoped react-hook-form form. The form is built
 * inside the host (via the shared `FormContainer`), which is mounted on open —
 * so `defaultValues` (sync or async) are evaluated at open time with the
 * resolved props, and Enter/Confirm submit through `form.handleSubmit`.
 *
 * There is no generic `open`: a form dialog opens as `create` or `edit`, and
 * that choice *is* the `FormMode` — the dialog never derives its intent from the
 * props. `create()` is the no-record shortcut (opens with `props = null`);
 * `edit(record)` takes the record being edited. The submit gate follows the
 * role (`create` → always submittable; `edit` → dirty). Validity never gates
 * Confirm — submitting an invalid form surfaces and focuses the first error.
 */
export const useFormDialog = <
  TFieldValues extends FieldValues,
  TOpenProps = void,
  TResult = TFieldValues,
>(
  options: FormDialogOptions<TFieldValues, TOpenProps, TResult>,
): FormDialogHandle<TOpenProps, TResult> => {
  const { t } = useTranslation('global')
  const { defaultValues, schema, successMessage, content, onSubmit, ...base } = options
  const internal = {
    ...base,
    variant: 'form',
    // Cancel by default; the confirm label is left to the host, which defaults it
    // from the opener's role (`create` → "Create", `edit` → "Save").
    confirmLabel: base.confirmLabel,
    cancelLabel: base.cancelLabel ?? t('dialog.cancel'),
    // Default onSubmit closes and resolves the opener with the form values.
    form: {
      defaultValues,
      schema,
      // Auto success feedback is gated on a real `onSubmit`: a collect-and-return
      // dialog (no handler) saved nothing, so it stays silent unless the caller
      // sets an explicit `successMessage`. Mirrors `FormContainerProvider`'s own
      // gating — the host fires the snackbar itself, so the gate has to live here
      // where we still know whether the caller wired a handler.
      successMessage: successMessage ?? (onSubmit ? undefined : false),
      content,
      onSubmit: onSubmit ?? ((data) => data),
    },
  } as InternalDialogOptions<TOpenProps, TResult>
  const { open, close, isOpen } = useDialogInstance<TOpenProps, TResult>(internal)

  // `create()` defaults the props to `null` (the "open with no record" shortcut);
  // both openers inject their role so the host gates Confirm accordingly.
  const create = useCallback(
    (props?: OpenInput<TOpenProps>) => open(props ?? (null as TOpenProps), 'create'),
    [open],
  )
  const edit = useCallback(
    (props?: OpenInput<TOpenProps>) => open(props, 'edit'),
    [open],
  )

  return useMemo(
    () => ({ create, edit: edit as FormDialogHandle<TOpenProps, TResult>['edit'], close, isOpen }),
    [create, edit, close, isOpen],
  )
}
