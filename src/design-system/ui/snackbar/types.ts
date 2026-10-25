import { AlertColor } from '@mui/material'
import { ReactNode } from 'react'

/** Options for `showSnackbar`. */
export interface ShowSnackbarOptions {
  /** Alert severity (color + icon). Default: `'info'`. */
  severity?: AlertColor
  /**
   * Per-message auto-dismiss override in ms, or `null` to keep the message up
   * until manually dismissed. Default: the provider's `autoHideDuration`.
   */
  autoHideDuration?: number | null
}

/**
 * The app-wide snackbar service, exposed by `useSnackbar`. Messages are queued
 * and shown one at a time, in the order fired — a new message waits its turn
 * behind the current one rather than replacing it.
 */
export interface SnackbarContextValue {
  /** Show a message. */
  showSnackbar: (message: ReactNode, options?: ShowSnackbarOptions) => void
  /**
   * Success shorthand. The message defaults to the global success message
   * (`global:success`). `FormContainer` / `useFormDialog` fire this automatically
   * after a clean submit, passing their own mode-specific default message.
   */
  showSuccess: (message?: ReactNode) => void
  /** Error shorthand. The message defaults to `global:error`. */
  showError: (message?: ReactNode) => void
}

/** One queued message (internal to the provider). */
export interface SnackbarItem {
  key: number
  message: ReactNode
  severity: AlertColor
  autoHideDuration?: number | null
}
