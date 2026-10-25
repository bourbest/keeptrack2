import type { HttpError } from '@src/api/http-error'

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: HttpError
  }
}
