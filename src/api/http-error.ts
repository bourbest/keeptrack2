/** A failed `http` call. `status` is undefined when no response arrived (network error, timeout). */
export class HttpError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly data?: unknown,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

export const isHttpError = (error: unknown): error is HttpError => error instanceof HttpError
