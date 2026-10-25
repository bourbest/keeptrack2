import { Box, CircularProgress, SxProps, Theme } from '@mui/material'
import { ReactNode } from 'react'
import { FieldValues } from 'react-hook-form'
import { useScrollIntoViewOnError } from '../../input/useScrollIntoViewOnError'
import { useFormContainerContext } from './FormContainerProvider'
import { FORM_MODES, type FormMethods } from './types'

const DefaultLoading = (
  <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
    <CircularProgress />
  </Box>
)

export interface FormBodyProps<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TSubmit = TFieldValues,
> {
  // The fields. A render prop receives the form methods (minus `watch` — read
  // values with `useWatch`, see `FormMethods`); plain JSX also works and can
  // reach the form through `useFormContext` (a `FormProvider` is always present).
  children: ReactNode | ((methods: FormMethods<TFieldValues, TContext, TSubmit>) => ReactNode)
  // Body shown while async `defaultValues` resolve. Default: a centered spinner.
  loadingContent?: ReactNode | (() => ReactNode)
  // Render the submit-error surface above the fields. Default: true.
  showError?: boolean
  // Styling for the underlying `<Box component="form">`.
  formSx?: SxProps<Theme>
}

// The `<form>` element + its body. While async `defaultValues` resolve it shows
// the loading view; otherwise it renders the fields with the error surface above
// them (a submit failure or an async-defaults rejection both land there). The
// form carries the shared `formId`, so a submit button anywhere (including a
// footer outside this element) submits it; Enter in a field submits natively.
const FormBody = <
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TSubmit = TFieldValues,
>({
  children,
  loadingContent,
  showError = true,
  formSx,
}: FormBodyProps<TFieldValues, TContext, TSubmit>) => {
  const { methods, mode, formId, submit, defaultsLoading, submitCount, error, errorSurface } =
    useFormContainerContext<TFieldValues, TContext, TSubmit>()

  // A **blur-triggered** live form (`autosave`) commits on blur: any field losing
  // focus flushes a commit. `onBlur` on the form catches the bubbling focusout
  // from every field, and `submit` routes a live form to its (validated, deduped)
  // emit — so an unchanged or invalid blur commits nothing. `filters` is
  // change-triggered instead (driven from `FormContainerProvider`), not on blur;
  // a button-driven form saves through its submit button.
  const commitsOnBlur = FORM_MODES[mode].live === 'blur'

  // Scroll the error surface into view on a failed submit, through the same
  // coordination as the fields. It sits above them, so it wins the "topmost"
  // comparison — a server error scrolls to the alert; `submitCount` re-scrolls
  // on each subsequent submit.
  const errorRef = useScrollIntoViewOnError(showError && !!error, undefined, submitCount)

  const renderBody = (): ReactNode => {
    if (defaultsLoading) {
      return typeof loadingContent === 'function'
        ? loadingContent()
        : (loadingContent ?? DefaultLoading)
    }
    const fields = typeof children === 'function' ? children(methods) : children
    return (
      <>
        {showError && errorSurface && <div ref={errorRef}>{errorSurface}</div>}
        {fields}
      </>
    )
  }

  return (
    <Box
      component="form"
      id={formId}
      onSubmit={(e) => {
        e.preventDefault()
        // The native form submit (the primary button and Enter) is the `'primary'`
        // origin; an alternate submit drives `submit(origin)` from its own button.
        void submit('primary')
      }}
      // A blur commit runs under the mode's own origin (`'autosave'`), so one
      // `onSubmit` can tell a blur-driven autosave from other origins.
      onBlur={commitsOnBlur ? () => void submit(mode) : undefined}
      noValidate
      sx={formSx}
    >
      {renderBody()}
    </Box>
  )
}

export default FormBody
