import type { ValidationMessage } from '@src/i18n/yup-locale'
import type { ParseKeys } from 'i18next'
import type { FieldError } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

const isValidationMessage = (value: unknown): value is ValidationMessage =>
  typeof value === 'object' && value !== null && 'key' in value

/**
 * The translated message of a field error. yup messages are `ValidationMessage` objects (see i18n/yup-locale.ts) that
 * react-hook-form carries untouched in `message`, despite its `string` typing; plain strings pass through.
 */
export const useFieldError = (error: FieldError | undefined): string | undefined => {
  const { t } = useTranslation()
  const message: unknown = error?.message
  if (isValidationMessage(message)) return String(t(message.key as ParseKeys, message.values))
  return typeof message === 'string' ? message : undefined
}
