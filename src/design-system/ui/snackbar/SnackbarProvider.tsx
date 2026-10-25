import { Alert, Snackbar, SnackbarCloseReason, SnackbarOrigin } from '@mui/material'
import {
  createContext,
  ReactNode,
  SyntheticEvent,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { ShowSnackbarOptions, SnackbarContextValue, SnackbarItem } from './types'

const SnackbarContext = createContext<SnackbarContextValue | null>(null)

/**
 * The snackbar service. Must be used under a `<SnackbarProvider>` — this is
 * also what `FormContainer` / `useFormDialog` use for their auto success
 * message, so every app mounts the provider at its root.
 */
export const useSnackbar = (): SnackbarContextValue => {
  const ctx = useContext(SnackbarContext)
  if (!ctx) throw new Error('useSnackbar was used outside of a <SnackbarProvider>.')
  return ctx
}

let messageCounter = 0
const nextMessageKey = () => (messageCounter += 1)

export interface SnackbarProviderProps {
  /** Where messages pop. Default: bottom-center. */
  anchorOrigin?: SnackbarOrigin
  /**
   * Auto-dismiss delay in ms, or `null` to keep messages up until manually
   * dismissed. Per-message override via `showSnackbar`'s options. Default: 4000.
   */
  autoHideDuration?: number | null
  children: ReactNode
}

// Rendered once at the app root, alongside DialogProvider. Holds the message
// queue and renders a single MUI <Snackbar> host: messages display one at a
// time, in the order fired. A new message waits its turn behind the current
// one; each closes on its auto-hide timer (or the close button), then the next
// shows after the exit transition (MUI's "consecutive snackbars" pattern, run
// as a true FIFO queue). i18n must sit above so the default success/error
// messages translate.
const SnackbarProvider = ({
  anchorOrigin,
  autoHideDuration = 4000,
  children,
}: SnackbarProviderProps) => {
  const { t } = useTranslation('global')

  const [queue, setQueue] = useState<readonly SnackbarItem[]>([])
  const [current, setCurrent] = useState<SnackbarItem | null>(null)
  const [open, setOpen] = useState(false)

  // Promote the next queued message whenever the host is idle. The queue only
  // advances once the current message has closed (its auto-hide timer or the
  // close button sets `open` false, and the exit transition clears `current`,
  // re-running this) — so every message gets its full display time and a burst
  // fired in one tick shows in order instead of collapsing to the last.
  useEffect(() => {
    if (current || queue.length === 0) return
    setCurrent(queue[0])
    setQueue((prev) => prev.slice(1))
    setOpen(true)
  }, [queue, current])

  const showSnackbar = useCallback((message: ReactNode, options?: ShowSnackbarOptions) => {
    setQueue((prev) => [
      ...prev,
      {
        key: nextMessageKey(),
        message,
        severity: options?.severity ?? 'info',
        autoHideDuration: options?.autoHideDuration,
      },
    ])
  }, [])

  const showSuccess = useCallback(
    (message?: ReactNode) => showSnackbar(message ?? t('success'), { severity: 'success' }),
    [showSnackbar, t],
  )

  const showError = useCallback(
    (message?: ReactNode) => showSnackbar(message ?? t('error'), { severity: 'error' }),
    [showSnackbar, t],
  )

  const value = useMemo<SnackbarContextValue>(
    () => ({ showSnackbar, showSuccess, showError }),
    [showSnackbar, showSuccess, showError],
  )

  const handleClose = useCallback(
    (_event: SyntheticEvent | Event, reason?: SnackbarCloseReason) => {
      // Clicking elsewhere shouldn't dismiss a status message mid-read.
      if (reason === 'clickaway') return
      setOpen(false)
    },
    [],
  )

  const handleExited = useCallback(() => setCurrent(null), [])

  return (
    <SnackbarContext.Provider value={value}>
      {children}
      <Snackbar
        key={current?.key}
        open={open}
        anchorOrigin={anchorOrigin ?? { vertical: 'bottom', horizontal: 'center' }}
        autoHideDuration={current?.autoHideDuration === undefined ? autoHideDuration : current.autoHideDuration}
        onClose={handleClose}
        slotProps={{ transition: { onExited: handleExited } }}
      >
        <Alert severity={current?.severity} onClose={() => setOpen(false)} sx={{ width: '100%' }}>
          {current?.message}
        </Alert>
      </Snackbar>
    </SnackbarContext.Provider>
  )
}

export default SnackbarProvider
