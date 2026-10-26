import type { ParseKeys } from 'i18next'
import { TranslatedError } from './translated-error'

/**
 * A refusal the server ties to one input (the current password): thrown from a form's `onSubmit`, `FormContainer` shows
 * it on the field of that name; elsewhere it is an ordinary `TranslatedError`.
 */
export class TranslatedFieldError extends TranslatedError {
  constructor(
    readonly field: string,
    key: ParseKeys,
    values?: Record<string, unknown>,
  ) {
    super(key, values)
    this.name = 'TranslatedFieldError'
  }
}
