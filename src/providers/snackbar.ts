import type { AlertColor } from '@mui/material'
import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  message: string
  severity: AlertColor
  /** `false` while it fades out: the message stays until the next toast. */
  open: boolean
}

// A module store rather than a context, so code outside React (the `MutationCache`) can show a toast too.
let current: Toast | null = null
let nextId = 0
const listeners = new Set<() => void>()

const update = (toast: Toast | null) => {
  current = toast
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Shows a toast, replacing the current one. Callable from anywhere; rendered by `SnackbarHost`. */
export const showSnackbar = (message: string, severity: AlertColor = 'success') =>
  update({ id: nextId++, message, severity, open: true })

export const hideSnackbar = () => {
  if (current?.open) update({ ...current, open: false })
}

/** The toast to display, `null` before the first one. For `SnackbarHost` only. */
export const useCurrentToast = () => useSyncExternalStore(subscribe, () => current)
