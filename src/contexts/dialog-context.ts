import type { Breakpoint } from '@mui/material'
import { createContext, use, type ReactNode } from 'react'

/** Renders a dialog's content; `close` resolves the promise returned by `openDialog` and unmounts the dialog. */
export type DialogRenderer<T> = (close: (result?: T) => void) => ReactNode

export interface DialogOptions {
  /** `false`: the backdrop and Escape do not close it, only its own buttons. Defaults to `true`. */
  dismissible?: boolean
  /** Defaults to `'sm'`. */
  maxWidth?: Breakpoint
}

export type OpenDialog = <T>(render: DialogRenderer<T>, options?: DialogOptions) => Promise<T | undefined>

export const DialogContext = createContext<OpenDialog | null>(null)

/** Low-level: prefer `useConfirmDialog` / `useFormDialog`. */
export const useOpenDialog = (): OpenDialog => {
  const ctx = use(DialogContext)
  if (!ctx) throw new Error('useOpenDialog was used outside of a <DialogProvider>.')
  return ctx
}
