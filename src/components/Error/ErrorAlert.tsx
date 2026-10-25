import { Alert, AlertTitle, type AlertProps } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { describeError } from './describeError'

interface ErrorAlertProps extends Omit<AlertProps, 'children'> {
  error: unknown
  /** Show the title line too; off for inline form errors. */
  withTitle?: boolean
}

const ErrorAlert = ({ error, withTitle = false, ...props }: ErrorAlertProps) => {
  const { t } = useTranslation()
  const { title, message } = describeError(error, t)

  return (
    <Alert severity="error" {...props}>
      {withTitle && <AlertTitle>{title}</AlertTitle>}
      {message}
    </Alert>
  )
}

export default ErrorAlert
