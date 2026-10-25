import { Alert, AlertProps, Box, styled } from '@mui/material'
import { forwardRef } from 'react'
import { useErrorMessages } from './hooks'
import { AnyError } from './types'

export interface ErrorAlertProps extends Omit<AlertProps, 'severity'> {
  error?: AnyError
  disabledGutterBottom?: boolean
}

const StyledErrorAlert = styled(Alert, {
  shouldForwardProp: (prop) => prop !== 'disabledGutterBottom',
})<{ disabledGutterBottom: boolean }>(({ disabledGutterBottom, theme }) => ({
  marginBottom: disabledGutterBottom ? undefined : theme.spacing(2),
}))

const ErrorAlert = forwardRef<HTMLDivElement, ErrorAlertProps>(
  ({ children, error, disabledGutterBottom = false, ...props }, ref) => {
    const messages = useErrorMessages(error)
    return (
      <StyledErrorAlert ref={ref} disabledGutterBottom={disabledGutterBottom} severity="error" {...props}>
        {children ??
          (messages.length > 1 ? (
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              {messages.map((message, index) => (
                <li key={index}>{message}</li>
              ))}
            </Box>
          ) : (
            messages[0]
          ))}
      </StyledErrorAlert>
    )
  },
)

ErrorAlert.displayName = 'ErrorAlert'

export default ErrorAlert
