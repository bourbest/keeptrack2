/** A failed `http` call. `status` is undefined when no response arrived (network error, timeout). */
export class HttpError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly data?: unknown,
  ) {
    super(message)
    this.name = new.target.name
  }
}

export const isHttpError = (error: unknown): error is HttpError => error instanceof HttpError

/**
 * `throwOnError` of a page's main query: a 403 or a 404 means the page cannot show anything, so it goes to the route's
 * `errorElement` (the error page, in place). Other failures stay in the page, as an `ErrorAlert` with "Retry".
 */
export const isPageError = (error: HttpError) => error.status === 403 || error.status === 404
