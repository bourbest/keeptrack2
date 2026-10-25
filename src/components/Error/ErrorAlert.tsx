import { Alert, AlertTitle, Button, type AlertProps } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { describeError } from '@src/errors/describe-error'

interface ErrorAlertProps extends Omit<AlertProps, 'children'> {
  error: unknown
  /** Show the title line too; off for inline form errors. */
  withTitle?: boolean
  /** Shows a "Retry" button, e.g. `refetch` of a page query that failed with a 5xx or a network error. */
  onRetry?: () => void
}

const ErrorAlert = ({ error, withTitle = false, onRetry, ...props }: ErrorAlertProps) => {
  const { t } = useTranslation()
  const { title, message } = describeError(error, t)

  return (
    <Alert
      severity="error"
      action={
        onRetry && (
          <Button color="inherit" size="small" onClick={onRetry}>
            {t('common.retry')}
          </Button>
        )
      }
      {...props}
    >
      {withTitle && <AlertTitle>{title}</AlertTitle>}
      {message}
    </Alert>
  )
}

export default ErrorAlert
