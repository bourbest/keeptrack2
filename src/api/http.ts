import { HttpError } from '@src/errors/http-error'
import { withSession } from './session'

const BASE_URL = import.meta.env.VITE_API_URL
const TIMEOUT_MS = 30_000

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface RequestOptions {
  query?: Record<string, string | number | boolean | null | undefined>
  /** Pass TanStack Query's `signal` so unmounted / superseded queries cancel the request. */
  signal?: AbortSignal
}

const buildUrl = (path: string, query: RequestOptions['query'] = {}): URL => {
  const url = new URL(BASE_URL + path, window.location.origin)
  for (const [key, value] of Object.entries(query)) {
    if (value != null) url.searchParams.set(key, String(value))
  }
  return url
}

const parseBody = async (response: Response): Promise<unknown> => {
  const text = await response.text()
  if (!text) return undefined
  return response.headers.get('Content-Type')?.includes('json') ? JSON.parse(text) : text
}

// Failures are thrown as `HttpError`, which `describeError`
// classifies by `status`: undefined means no response arrived.
const request = async <T>(method: Method, path: string, body: unknown, { query, signal }: RequestOptions = {}) => {
  const timeout = AbortSignal.timeout(TIMEOUT_MS)

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
  } catch (error) {
    // Caller cancellation: let the AbortError through so TanStack Query treats it as a cancel, not a failure.
    if (signal?.aborted) throw error
    throw new HttpError(timeout.aborted ? `timeout of ${TIMEOUT_MS}ms exceeded` : 'Network Error')
  }

  const data = await parseBody(response)
  if (!response.ok) throw new HttpError(`Request failed with status code ${response.status}`, response.status, data)
  return data as T
}

// A 401 prompts the user to sign in again, then replays the request (see `withSession`).
const send = <T>(method: Method, path: string, body: unknown, options?: RequestOptions) =>
  withSession(() => request<T>(method, path, body, options))

export const http = {
  get: <T>(path: string, options?: RequestOptions) => send<T>('GET', path, undefined, options),
  delete: <T = void>(path: string, options?: RequestOptions) => send<T>('DELETE', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) => send<T>('POST', path, body, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) => send<T>('PUT', path, body, options),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) => send<T>('PATCH', path, body, options),
}
