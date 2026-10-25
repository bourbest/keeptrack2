import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from './describeError'
import { AnyError } from './types'

// The localized display message(s) for an error — the `messages` projection of
// `describeError`.
export const useErrorMessages = (error: AnyError, defaultMessage?: string): string[] => {
  const { t } = useTranslation()
  return useMemo<string[]>(
    () => describeError(error, t, defaultMessage).messages,
    [defaultMessage, error, t],
  )
}

export const useErrorMessage = (error: AnyError, defaultMessage?: string): string | undefined => {
  const messages = useErrorMessages(error, defaultMessage)
  return messages.length > 0 ? messages.join('\n') : undefined
}
