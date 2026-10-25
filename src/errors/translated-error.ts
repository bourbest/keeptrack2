import type { ParseKeys } from 'i18next'

/** An error whose message is an i18n key, shown as-is by the error pipeline (e.g. thrown from a form's `onSubmit`). */
export class TranslatedError extends Error {
  constructor(
    readonly key: ParseKeys,
    readonly values?: Record<string, unknown>,
  ) {
    super(key)
    this.name = 'TranslatedError'
  }
}
