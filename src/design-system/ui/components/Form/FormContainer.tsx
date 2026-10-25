import { SxProps, Theme } from '@mui/material'
import { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FieldValues, UseFormReturn } from 'react-hook-form'
import FormActionButtons, { type FormActionButtonsProps } from './FormActionButtons'
import FormBody from './FormBody'
import FormContainerProvider from './FormContainerProvider'
import {
  FORM_MODES,
  FormContainerOnError,
  FormDraftValues,
  type FormMethods,
  FormMode,
  FormSchema,
  FormSetup,
  FormSubmitValues,
  FormSuccessMessage,
  SubmitOrigin,
} from './types'
import { usePageActions } from '../../dashboard/usePageActions'

type FormContainerChildren<TDraft extends FieldValues, TContext, TSubmit> =
  | ReactNode
  | ((methods: FormMethods<TDraft, TContext, TSubmit>) => ReactNode)

// `S` is the concrete schema type inferred from `useFormSetup`'s return, from
// which the form's **Draft** (`FormDraftValues`, what fields/`useWatch`/`setValue`
// see) and **Submit** (`FormSubmitValues`, what `onSubmit` receives) are derived
// with no call-site generics. `TFieldValues` is the schema-less fallback (or an
// explicitly-supplied type), used only when there's no schema.
export interface FormContainerProps<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TSubmitResult = unknown,
  S extends FormSchema | undefined = undefined,
  TSubmit = FormSubmitValues<S, TFieldValues>,
> {
  // Factory hook producing this form's setup (resolver / defaultValues / mode /
  // context). Called inside the container, so derived or async default values
  // are evaluated at mount — what makes seeding a form from async or
  // just-resolved data clean (mount-on-open dialogs, lazy stepper steps).
  useFormSetup: () => FormSetup<S, TContext>
  // What the form is doing — the one knob that decides the submit button's gate,
  // label, and tone (see `FormMode` / `FORM_MODES`): `create`/`step`/`delete` are
  // always submittable, `edit`/`search` enable once dirty. Required: declare
  // intent rather than wiring dirty/valid/mode flags by hand.
  mode: FormMode
  // Awaited submit handler — wired to the native <form> (so Enter submits) and
  // to the primary button. Handed the `origin` of the affordance that fired
  // (`'primary'` for the primary button / Enter, or an alternate submit's own
  // origin), so one handler can branch on which submit fired. While it runs the
  // container disables every field and spins the submit button; a throw is
  // captured and surfaced (see `onError`). Throw a `TranslatedError(key, params)`
  // to show a localized message without a call-site `t()`. Omit when a parent
  // drives submission via the `ref` handle. Its (awaited) return value is handed
  // to a `successMessage` callback.
  //
  // Return `false` (or a promise resolving to it) to **cancel** the submit: the
  // form is left as-is (not reset to pristine) and no success feedback fires,
  // with no error surfaced — for when the handler decides at runtime that
  // nothing was saved, e.g. a confirm dialog opened inside `onSubmit` was
  // dismissed. (Same `false`-cancels contract as a dialog's `onConfirm`.)
  onSubmit?: (
    values: TSubmit,
    methods: UseFormReturn<FormDraftValues<S, TFieldValues>, TContext, TSubmit>,
    origin: SubmitOrigin,
  ) => TSubmitResult | false
  // Customize / suppress the surface shown for a failed submit (default:
  // `<ErrorAlert>` above the fields, dismissable).
  onError?: FormContainerOnError
  // Success feedback for a clean submit, shown through the app's
  // `SnackbarProvider`. Omit for the mode's default message (`create` →
  // "Created", `edit`/`autosave` → "Changes saved", `delete` → "Deleted"), pass
  // a node to customize, a callback to build the message from the `onSubmit`
  // result (a translation with params from the saved data), or `false` to
  // disable for this form.
  successMessage?: FormSuccessMessage<Awaited<TSubmitResult>, TSubmit>
  // Form body. A render prop receives the form methods; plain JSX also works and
  // can reach the form through `useFormContext` (the body is wrapped in
  // FormProvider).
  children: FormContainerChildren<FormDraftValues<S, TFieldValues>, TContext, TSubmit>
  // Native <form> id. Lets a button outside the form submit it via
  // `<Button type="submit" form={id}>`. Defaults to a generated id.
  id?: string
  // Disable the whole form: every field goes read-only and the submit button
  // disables, the same way the form locks itself mid-submit. For a form held
  // inert by an external condition (e.g. read-only access). Independent of the
  // container's own `loading`.
  disabled?: boolean
  // Styling applied to the underlying `<Box component="form">`.
  formSx?: SxProps<Theme>
  // Body shown while async `defaultValues` resolve. Default: a centered spinner.
  loadingContent?: ReactNode | (() => ReactNode)

  // --- Built-in action row ---
  // Hide the built-in action row entirely. Use when an embedding parent (a
  // dialog footer, a stepper's navigation) renders the buttons itself, reaching
  // this form through `useFormContainerContext`.
  hideActions?: boolean
  // Primary (submit) button overrides. `submitLoading` defaults to the form's
  // `loading`, so an async `onSubmit` shows a spinner with no wiring.
  submitLabel?: ReactNode
  // Optional secondary button (e.g. Cancel). Rendered only when `onSecondary`
  // is provided.
  secondaryLabel?: ReactNode
  onSecondary?: () => void
  // Extra buttons in the action row, between the secondary and primary buttons.
  actions?: ReactNode
  // Size of the built-in primary + secondary action buttons — e.g. `large` for a
  // page-action footer's principal CTA. Buttons supplied via `actions` set their own.
  actionSize?: FormActionButtonsProps['size']
  // Tone of the secondary (Cancel) button — defaults to neutral; pass e.g.
  // `destructive` for a discard-style cancel.
  secondaryTone?: FormActionButtonsProps['secondaryTone']
  // Pin the action row to the bottom of the dashboard content area (a full-width
  // page-action footer) so it stays reachable on a tall, scrolling form. The row
  // keeps the full form lifecycle (submit, spinner, dirty-gate) — it's the same
  // buttons, relocated. Requires a `DashboardLayout` ancestor; without one it
  // renders inline (with a console warning), and it's ignored inside a dialog (use
  // `useFormDialog`, which pins its own footer). Default: false.
  pageActions?: boolean
}

// A self-contained react-hook-form host: it builds the form from `useFormSetup`,
// provides it to the body (render prop and FormProvider), renders a uniform
// submit row, and submits on Enter. Built on `FormContainerProvider` +
// `FormBody` + `FormActionButtons` — the same foundation a dialog composes by
// placing the body and footer in separate subtrees. Set `hideActions` and reach
// the form through `useFormContainerContext` to embed it elsewhere.
const FormContainer = <
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TSubmitResult = unknown,
  S extends FormSchema | undefined = undefined,
  TSubmit = FormSubmitValues<S, TFieldValues>,
>({
  useFormSetup,
  mode,
  onSubmit,
  onError,
  successMessage,
  children,
  id,
  disabled,
  formSx,
  loadingContent,
  hideActions,
  submitLabel,
  secondaryLabel,
  onSecondary,
  actions,
  actionSize,
  secondaryTone,
  pageActions,
}: FormContainerProps<TFieldValues, TContext, TSubmitResult, S, TSubmit>) => {
  // A live form (`autosave` / `filters`) commits on its own trigger and has no
  // submit affordance, so it never renders an action row — `hideActions`/
  // `pageActions` are forced off (an explicit `hideActions={false}` can't opt back
  // in; there's nothing to show).
  const isLive = FORM_MODES[mode].live != null

  const { pinned, node } = usePageActions(!!pageActions && !isLive)

  // The action row is the same element whether inline or pinned — portaling keeps
  // it a React child of the provider, so submit/spinner/dirty-gate flow unchanged.
  const actionRow = !hideActions && !isLive ? (
    <FormActionButtons
      primaryLabel={submitLabel}
      secondaryLabel={secondaryLabel}
      onSecondary={onSecondary}
      actions={actions}
      disableMargin={pinned}
      size={actionSize}
      secondaryTone={secondaryTone}
    />
  ) : null

  return (
    <FormContainerProvider<FormDraftValues<S, TFieldValues>, TContext, TSubmitResult, TSubmit>
      useFormSetup={
        useFormSetup as unknown as () => FormSetup<
          FormSchema | undefined,
          TContext,
          FormDraftValues<S, TFieldValues>
        >
      }
      mode={mode}
      onSubmit={onSubmit}
      onError={onError}
      successMessage={successMessage}
      id={id}
      disabled={disabled}
    >
      <FormBody<FormDraftValues<S, TFieldValues>, TContext, TSubmit>
        loadingContent={loadingContent}
        formSx={formSx}
      >
        {children}
      </FormBody>
      {actionRow && (pinned && node ? createPortal(actionRow, node) : actionRow)}
    </FormContainerProvider>
  )
}

export default FormContainer
