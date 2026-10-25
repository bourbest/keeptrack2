import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionButton, type ActionButtonProps } from '../../button'
import { useFormContainerContext } from './FormContainerProvider'
import { FORM_MODES, type SubmitOrigin } from './types'

export interface FormSubmitButtonProps
  extends Omit<
    ActionButtonProps,
    'type' | 'form' | 'children' | 'loading' | 'emphasis' | 'tone' | 'disabled' | 'onClick'
  > {
  label?: ReactNode
  // Which submit this button fires, handed to the form's single `onSubmit` so
  // one handler can branch (a primary save vs an "approve"). Defaults to
  // `'primary'` — the same submit as the native form (Enter). A non-primary
  // origin can't ride the native form submit, so the button drives the context
  // `submit(origin)` directly on click instead.
  origin?: SubmitOrigin
}

// The submit button of a `FormContainerProvider` form — both the look and the
// behaviour. The look comes from the form's `mode` via `FORM_MODES`: the submit
// is always the surface's `principal` action, and its tone follows the mode (so
// a `delete` mode renders a destructive submit). The behaviour: it submits the
// form by id (so it can live anywhere under the provider — the default action
// row, a summary card, a dialog footer), spins while the submit runs, and
// disables while async defaults resolve, a busy blocker is registered, or the
// mode's gate (`canSubmit`) says it isn't ready (only `edit`, until the form is
// dirty — validity never disables it, so submitting an invalid form surfaces and
// focuses the first error). The default label follows the mode's
// `submitLabelKey`: `create` → "Create", `edit` → "Save", `step` → "Next",
// `delete` → "Delete", `search` → "Search" (override via `label`).
const FormSubmitButton = ({ label, origin = 'primary', ...props }: FormSubmitButtonProps) => {
  const { t } = useTranslation('global')
  const { formId, loading, defaultsLoading, busy, canSubmit, mode, submit } = useFormContainerContext()
  const { submitLabelKey, tone } = FORM_MODES[mode]
  const isPrimary = origin === 'primary'

  return (
    <ActionButton
      {...props}
      tone={tone}
      emphasis="principal"
      loading={loading || defaultsLoading}
      disabled={busy || !canSubmit}
      // The primary submits the form natively (so Enter and this button share one
      // path); an alternate origin can't ride native submit, so it drives the
      // context `submit(origin)` directly on click.
      {...(isPrimary
        ? { type: 'submit' as const, form: formId }
        : { type: 'button' as const, onClick: () => void submit(origin) })}
    >
      {label ?? t(submitLabelKey)}
    </ActionButton>
  )
}

export default FormSubmitButton
