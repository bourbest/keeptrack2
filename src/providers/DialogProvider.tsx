import { Dialog } from '@mui/material'
import { DialogContext, type DialogOptions, type DialogRenderer, type OpenDialog } from '@src/contexts/dialog-context'
import { useCallback, useState, type ReactNode } from 'react'

interface Entry {
  id: number
  open: boolean
  render: DialogRenderer<unknown>
  options: DialogOptions
  resolve: (result: unknown) => void
}

const CLOSE_TRANSITION_MS = 300
let nextId = 0

/** Hosts promise-based dialogs: each `openDialog` call stacks a MUI Dialog and settles when it closes. */
const DialogProvider = ({ children }: { children: ReactNode }) => {
  const [entries, setEntries] = useState<Entry[]>([])

  const openDialog = useCallback<OpenDialog>(
    <T,>(render: DialogRenderer<T>, options: DialogOptions = {}) =>
      new Promise<T | undefined>((resolve) => {
        const entry: Entry = {
          id: nextId++,
          open: true,
          render: render as DialogRenderer<unknown>,
          options,
          resolve: resolve as (result: unknown) => void,
        }
        setEntries((current) => [...current, entry])
      }),
    [],
  )

  // Resolve now, unmount after the exit transition.
  const close = (entry: Entry, result?: unknown) => {
    entry.resolve(result)
    setEntries((current) => current.map((e) => (e.id === entry.id ? { ...e, open: false } : e)))
    setTimeout(() => setEntries((current) => current.filter((e) => e.id !== entry.id)), CLOSE_TRANSITION_MS)
  }

  return (
    <DialogContext value={openDialog}>
      {children}
      {entries.map((entry) => (
        <Dialog
          key={entry.id}
          open={entry.open}
          onClose={() => entry.options.dismissible !== false && close(entry)}
          maxWidth={entry.options.maxWidth ?? 'sm'}
          fullWidth
        >
          {entry.render((result) => close(entry, result))}
        </Dialog>
      ))}
    </DialogContext>
  )
}

export default DialogProvider
