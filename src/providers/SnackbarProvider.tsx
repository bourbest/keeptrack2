import { Alert, Snackbar, type AlertColor } from '@mui/material'
import { SnackbarContext, type ShowSnackbar } from '@src/contexts/snackbar-context'
import { useCallback, useState, type ReactNode } from 'react'

interface Toast {
  id: number
  message: string
  severity: AlertColor
}

/** One toast at a time; a new one replaces the current. */
const SnackbarProvider = ({ children }: { children: ReactNode }) => {
  const [toast, setToast] = useState<Toast | null>(null)
  const [open, setOpen] = useState(false)

  const show = useCallback<ShowSnackbar>((message, severity = 'success') => {
    setToast({ id: Date.now(), message, severity })
    setOpen(true)
  }, [])

  return (
    <SnackbarContext.Provider value={show}>
      {children}
      <Snackbar
        key={toast?.id}
        open={open}
        autoHideDuration={toast?.severity === 'error' ? 8000 : 4000}
        onClose={(_, reason) => reason !== 'clickaway' && setOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={toast?.severity} variant="filled" onClose={() => setOpen(false)}>
          {toast?.message}
        </Alert>
      </Snackbar>
    </SnackbarContext.Provider>
  )
}

export default SnackbarProvider
