import { Alert, Snackbar } from '@mui/material'
import { hideSnackbar, useCurrentToast } from './snackbar'

/** Renders the toast shown by `showSnackbar`: one at a time, a new one replaces the current. */
const SnackbarHost = () => {
  const toast = useCurrentToast()

  return (
    <Snackbar
      key={toast?.id}
      open={!!toast?.open}
      autoHideDuration={toast?.severity === 'error' ? 8000 : 4000}
      onClose={(_, reason) => reason !== 'clickaway' && hideSnackbar()}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      <Alert severity={toast?.severity} variant="filled" onClose={hideSnackbar}>
        {toast?.message}
      </Alert>
    </Snackbar>
  )
}

export default SnackbarHost
