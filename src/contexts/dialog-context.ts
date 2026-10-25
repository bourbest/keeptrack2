import { createContext, useContext, type ReactNode } from 'react'

/** Renders a dialog's content; `close` resolves the promise returned by `openDialog` and unmounts the dialog. */
export type DialogRenderer<T> = (close: (result?: T) => void) => ReactNode

export type OpenDialog = <T>(render: DialogRenderer<T>) => Promise<T | undefined>

export const DialogContext = createContext<OpenDialog | null>(null)

/** Low-level: prefer `useConfirmDialog` / `useFormDialog`. */
export const useOpenDialog = (): OpenDialog => {
  const ctx = useContext(DialogContext)
  if (!ctx) throw new Error('useOpenDialog was used outside of a <DialogProvider>.')
  return ctx
}
