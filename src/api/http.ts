import { HttpError } from '@src/errors/http-error'
import { CSRF_HEADER, getCsrfToken } from './csrf'
import { withSession } from './session'

const BASE_URL = import.meta.env.VITE_API_URL
const TIMEOUT_MS = 30_000

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface RequestOptions {
  query?: Record<string, string | number | boolean | null | undefined>
  /** Pass TanStack Query's `signal` so unmounted / superseded queries cancel the request. */
  signal?: AbortSignal
  /** `path` is relative to the server's root rather than to `VITE_API_URL` (an uploaded file's `uri`). */
  fromServerRoot?: boolean
  /** Sign-in: a 401 means refused credentials, not an expired session, so no reconnection prompt. */
  withoutSession?: boolean
}

export interface UploadOptions {
  /** Fraction sent, from 0 to 1. Not emitted through the MSW mock (its worker reports no upload progress). */
  onProgress?: (fraction: number) => void
  signal?: AbortSignal
}

/** A downloaded file; `filename` comes from `Content-Disposition`. */
export interface DownloadedFile {
  blob: Blob
  filename: string | undefined
}

const buildUrl = (path: string, { query = {}, fromServerRoot }: RequestOptions = {}): URL => {
  const apiUrl = new URL(BASE_URL || '/', window.location.origin)
  const url = new URL(fromServerRoot ? path : BASE_URL + path, fromServerRoot ? apiUrl.origin : window.location.origin)
  for (const [key, value] of Object.entries(query)) {
    if (value != null) url.searchParams.set(key, String(value))
  }
  return url
}

// The server reads the CSRF token on every method but GET.
const csrfHeaders = (method: Method): Record<string, string> => {
  const token = method === 'GET' ? null : getCsrfToken()
  return token ? { [CSRF_HEADER]: token } : {}
}

const parseText = (text: string, contentType: string | null): unknown => {
  if (!text) return undefined
  return contentType?.includes('json') ? JSON.parse(text) : text
}

const statusError = (status: number, data: unknown) =>
  new HttpError(`Request failed with status code ${status}`, status, data)

/** `attachment; filename="x.csv"` or RFC 5987 `filename*=UTF-8''x.csv`. */
const filenameFromDisposition = (disposition: string | null): string | undefined => {
  if (!disposition) return undefined
  const encoded = /filename\*\s*=\s*[^']*''([^;]+)/i.exec(disposition)
  if (encoded) return decodeURIComponent(encoded[1].trim())
  return /filename\s*=\s*"?([^";]+)"?/i.exec(disposition)?.[1].trim()
}

// Failures are thrown as `HttpError`, which `describeError`
// classifies by `status`: undefined means no response arrived.
const fetchResponse = async (method: Method, path: string, body: unknown, options: RequestOptions = {}) => {
  const { signal } = options
  const timeout = AbortSignal.timeout(TIMEOUT_MS)

  let response: Response
  try {
    response = await fetch(buildUrl(path, options), {
      method,
      credentials: 'include',
      headers: { ...csrfHeaders(method), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
  } catch (error) {
    // Caller cancellation: let the AbortError through so TanStack Query treats it as a cancel, not a failure.
    if (signal?.aborted) throw error
    throw new HttpError(timeout.aborted ? `timeout of ${TIMEOUT_MS}ms exceeded` : 'Network Error')
  }

  if (!response.ok) {
    throw statusError(response.status, parseText(await response.text(), response.headers.get('Content-Type')))
  }
  return response
}

const request = async <T>(method: Method, path: string, body: unknown, options?: RequestOptions) => {
  const response = await fetchResponse(method, path, body, options)
  return parseText(await response.text(), response.headers.get('Content-Type')) as T
}

const getBlob = async (path: string, options?: RequestOptions): Promise<DownloadedFile> => {
  const response = await fetchResponse('GET', path, undefined, options)
  return { blob: await response.blob(), filename: filenameFromDisposition(response.headers.get('Content-Disposition')) }
}

// XHR, the only exception to fetch: fetch reports no upload progress. Sent as multipart, the file in the `file` part.
const putFile = <T>(path: string, file: File, { onProgress, signal }: UploadOptions = {}) =>
  new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', buildUrl(path))
    xhr.withCredentials = true
    for (const [name, value] of Object.entries(csrfHeaders('PUT'))) xhr.setRequestHeader(name, value)

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total)
    }
    // `onload` of the request, not of `xhr.upload`: the latter never fires through the mock.
    xhr.onload = () => {
      const data = parseText(xhr.responseText, xhr.getResponseHeader('Content-Type'))
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as T)
      else reject(statusError(xhr.status, data))
    }
    xhr.onerror = () => reject(new HttpError('Network Error'))
    xhr.onabort = () => reject(new DOMException('The upload was aborted.', 'AbortError'))
    signal?.addEventListener('abort', () => xhr.abort(), { once: true })

    const form = new FormData()
    form.append('file', file)
    xhr.send(form)
  })

// A 401 prompts the user to sign in again, then replays the request (see `withSession`).
const send = <T>(method: Method, path: string, body: unknown, options?: RequestOptions) =>
  options?.withoutSession
    ? request<T>(method, path, body, options)
    : withSession(() => request<T>(method, path, body, options))

export const http = {
  get: <T>(path: string, options?: RequestOptions) => send<T>('GET', path, undefined, options),
  /** `body`: the old API takes the ids of a batch delete in the body. */
  delete: <T = void>(path: string, body?: unknown, options?: RequestOptions) => send<T>('DELETE', path, body, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) => send<T>('POST', path, body, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) => send<T>('PUT', path, body, options),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) => send<T>('PATCH', path, body, options),
  getBlob: (path: string, options?: RequestOptions) => withSession(() => getBlob(path, options)),
  /** PUT of `file` as multipart; restarted from zero if a 401 is replayed. */
  upload: <T>(path: string, file: File, options?: UploadOptions) => withSession(() => putFile<T>(path, file, options)),
}
