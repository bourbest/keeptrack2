import { Box } from '@mui/material'
import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionButton, type ActionButtonProps } from '../../button'
import { useFormContainerContext } from './FormContainerProvider'
import FormSubmitButton from './FormSubmitButton'

export interface FormActionButtonsProps {
  primaryLabel?: ReactNode
  hidePrimary?: boolean
  secondaryLabel?: ReactNode
  onSecondary?: () => void
  // Extra consumer-defined buttons, rendered immediately before the submit.
  actions?: ReactNode
  // Drop the row's top margin. Set when the row is portaled into a container that
  // owns its own padding (the sticky page-action footer), so it isn't doubled up.
  disableMargin?: boolean
  // Size for the row's primary + secondary buttons (e.g. `large` for a page-action
  // footer's principal CTA). Any button passed via `actions` sets its own size.
  size?: ActionButtonProps['size']
  // Tone for the secondary (Cancel) button. Defaults to the neutral `default`
  // tone; pass e.g. `destructive` for a discard-style cancel.
  secondaryTone?: ActionButtonProps['tone']
}

// The form's action row: an optional Cancel anchored left, and the
// `FormSubmitButton` anchored right with any extra `actions` beside it. The
// submit wires itself through the form context (id, spinner, gates), so this
// row must render under a `FormContainerProvider`.
const FormActionButtons = ({
  primaryLabel,
  hidePrimary,
  secondaryLabel,
  onSecondary,
  actions,
  disableMargin,
  size,
  secondaryTone,
}: FormActionButtonsProps) => {
  const { t } = useTranslation('global')
  const { loading } = useFormContainerContext()

  return (
    <Box
      sx={{
        mt: disableMargin ? 0 : 2,
        display: 'flex',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 1,
      }}
    >
      <div>
        {onSecondary && (
          <ActionButton size={size} tone={secondaryTone} type="button" onClick={onSecondary} disabled={loading}>
            {secondaryLabel ?? t('cancel')}
          </ActionButton>
        )}
      </div>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        {actions && <Box sx={{ display: 'flex', gap: 1 }}>{actions}</Box>}
        {!hidePrimary && <FormSubmitButton size={size} label={primaryLabel} />}
      </Box>
    </Box>
  )
}

export default FormActionButtons
