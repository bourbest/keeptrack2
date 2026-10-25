import type { DefaultNamespace, FlatNamespace, ParseKeys, TOptions } from '@ds/core/i18n'

// A valid i18n key under namespace `Ns`. Falls back to `string` in the library
// (no resource augmentation here); resolves to the real key union in consumer
// apps that augment `CustomTypeOptions` — so `new TranslatedError(...)` call
// sites are checked against the app's translations for the chosen namespace.
export type TranslationKey<Ns extends FlatNamespace = DefaultNamespace> = ParseKeys<Ns>

// Interpolation / pluralization params forwarded to `t(key, options)`.
export type TranslationOptions = TOptions

/**
 * An error that carries an i18n key (+ interpolation params, + optional
 * namespace) instead of a literal message. Throw it where an error is surfaced
 * through `ErrorAlert` / `useErrorMessage` — most usefully from a form's
 * `onSubmit` — to show a localized message; `useErrorMessage` translates the
 * key natively, so no call-site `t()` is needed.
 *
 * `ns` defaults to the default namespace; pass it to key the error elsewhere
 * (e.g. `'global'`). The `key` is type-checked against whichever namespace `ns`
 * selects.
 *
 * @example
 *   // default namespace
 *   throw new TranslatedError('employee.create.duplicateEmail', { email })
 *   // another namespace
 *   throw new TranslatedError('error', undefined, 'global')
 */
export class TranslatedError<Ns extends FlatNamespace = DefaultNamespace> extends Error {
  readonly key: TranslationKey<Ns>
  readonly options?: TranslationOptions
  readonly ns?: Ns

  constructor(key: TranslationKey<Ns>, options?: TranslationOptions, ns?: Ns) {
    // Keep the key as the raw `message` so a non-translating consumer
    // (`getErrorMessage` called without a `t`) still surfaces something.
    super(String(key))
    this.name = 'TranslatedError'
    this.key = key
    this.options = options
    this.ns = ns
    // Preserve `instanceof` across down-level transpilation of `extends Error`.
    Object.setPrototypeOf(this, TranslatedError.prototype)
  }
}

// One translatable message — the same (key, options, ns) a `TranslatedError`
// carries, as a plain object for batching into a `MultiTranslatedError`.
export interface TranslatedMessage {
  key: TranslationKey
  options?: TranslationOptions
  ns?: FlatNamespace
}

/**
 * Like `TranslatedError`, but carries several translatable messages at once —
 * e.g. a batch of submit/validation failures. `useErrorMessages` / `ErrorAlert`
 * render them all (as a list when there's more than one); the message keys are
 * typed against the app's i18n resources, same as `TranslatedError`.
 *
 * @example
 *   throw new MultiTranslatedError(
 *     validationErrors.map((e) => ({ key: e.messageKey, options: e.messageArgs })),
 *   )
 */
export class MultiTranslatedError extends Error {
  readonly messages: readonly TranslatedMessage[]

  constructor(messages: readonly TranslatedMessage[]) {
    super(`${messages.length} translated error(s)`)
    this.name = 'MultiTranslatedError'
    this.messages = messages
    // Preserve `instanceof` across down-level transpilation of `extends Error`.
    Object.setPrototypeOf(this, MultiTranslatedError.prototype)
  }
}
