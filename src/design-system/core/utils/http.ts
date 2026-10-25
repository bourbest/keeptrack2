/**
 * A failed HTTP call, thrown by the app's fetch wrapper. `status` / `data` are
 * the response's; both are undefined when no response arrived (network failure,
 * timeout).
 */
export class HttpError<T = unknown> extends Error {
  readonly status?: number
  readonly data?: T

  constructor(message: string, status?: number, data?: T) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.data = data
  }
}

export const isHttpError = <T = unknown>(error: unknown): error is HttpError<T> => error instanceof HttpError
