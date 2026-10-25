import { Tooltip } from '@mui/material'
import type { LucideIcon } from 'lucide-react'
import { ReactNode } from 'react'
import { ActionButton, type Tone } from '../button'
import ActionFooter from '../components/ActionFooter'

export interface DialogFooterProps {
  /** Far-left, detached actions (sub-action menu, a "delete" link). */
  additionalActions?: ReactNode
  /** Right cluster, immediately left of Cancel/Confirm (alternate submits). */
  confirmAdjacentActions?: ReactNode

  cancelLabel: ReactNode
  onCancel: () => void
  hideCancel?: boolean
  cancelDisabled?: boolean

  confirmLabel: ReactNode
  /** Lucide icon before the confirm label — the button sizes it. */
  confirmIcon?: LucideIcon
  hideConfirm?: boolean
  /** Confirm button tone (the confirm is always the `principal` emphasis). Default: `'default'`. */
  confirmTone?: Tone
  /** `'submit'` lets the button submit a form (form dialogs). */
  confirmType?: 'button' | 'submit'
  /**
   * Associates a `type="submit"` confirm with a `<form>` by id, so it submits a
   * form it isn't nested inside — the footer lives in `DialogActions`, outside
   * the form rendered in `DialogContent`.
   */
  confirmForm?: string
  confirmLoading?: boolean
  confirmDisabled?: boolean
  /** Omit for `confirmType="submit"` (the native form submission handles it). */
  onConfirm?: () => void
  /** Tooltip on the confirm button. Shown even when Confirm is disabled. */
  confirmTooltip?: ReactNode
}

// Behavior-free: given button props/nodes, it fills the shared `ActionFooter`
// band with a dialog's confirm/cancel vocabulary. It owns no state — every label
// / disabled / loading / handler is supplied by `DialogHost`.
const DialogFooter = ({
  additionalActions,
  confirmAdjacentActions,
  cancelLabel,
  onCancel,
  hideCancel,
  cancelDisabled,
  confirmLabel,
  confirmIcon,
  hideConfirm,
  confirmTone = 'default',
  confirmType = 'button',
  confirmForm,
  confirmLoading,
  confirmDisabled,
  onConfirm,
  confirmTooltip,
}: DialogFooterProps) => {
  const confirmButton = (
    <ActionButton
      tone={confirmTone}
      emphasis="principal"
      type={confirmType}
      form={confirmForm}
      startIcon={confirmIcon}
      onClick={onConfirm}
      loading={confirmLoading}
      disabled={confirmDisabled}
    >
      {confirmLabel}
    </ActionButton>
  )

  return (
    <ActionFooter leading={additionalActions}>
      {confirmAdjacentActions}
      {!hideCancel && (
        <ActionButton type="button" onClick={onCancel} disabled={cancelDisabled}>
          {cancelLabel}
        </ActionButton>
      )}
      {!hideConfirm &&
        // A disabled button doesn't fire pointer events, so wrap it in a span
        // for the tooltip to work while Confirm is disabled (MUI requirement).
        (confirmTooltip ? (
          <Tooltip title={confirmTooltip}>
            <span>{confirmButton}</span>
          </Tooltip>
        ) : (
          confirmButton
        ))}
    </ActionFooter>
  )
}

export default DialogFooter
