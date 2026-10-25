import type { HttpError } from '@src/errors/http-error'
import type { ParseKeys } from 'i18next'

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: HttpError
    // Read by the `MutationCache` in `query-client.ts`.
    mutationMeta: {
      /** Toast shown when the mutation succeeds. */
      success?: ParseKeys
      /** The caller shows the error itself (a form): no error toast. */
      inlineError?: boolean
    }
  }
}
