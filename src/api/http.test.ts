import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Reauthenticate } from './session'

const ORIGIN = 'http://app.test'

const load = async (apiUrl = '/api') => {
  vi.resetModules()
  vi.stubEnv('VITE_API_URL', apiUrl)
  const { http } = await import('./http')
  const { HttpError } = await import('@src/errors/http-error')
  const { setReauthenticate } = await import('./session')
  return { http, HttpError, setReauthenticate }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } })
const text = (status: number, body: string) => new Response(body, { status, headers: { 'Content-Type': 'text/plain' } })
/** No `Content-Type` at all. */
const bare = (status: number, body: string) => new Response(new TextEncoder().encode(body), { status })

let fetchMock: ReturnType<typeof vi.fn>

const sent = (call = 0) => {
  const [url, init] = fetchMock.mock.calls[call] as [URL, RequestInit]
  return { url: String(url), init }
}

beforeEach(() => {
  vi.stubGlobal('window', { location: { origin: ORIGIN } })
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('http requests', () => {
  it('sends a GET with the session cookie, no body and no content type', async () => {
    const { http } = await load()
    fetchMock.mockResolvedValue(json(200, { ok: 1 }))

    expect(await http.get('/clients')).toEqual({ ok: 1 })

    const { url, init } = sent()
    expect(url).toBe(`${ORIGIN}/api/clients`)
    expect(init.method).toBe('GET')
    expect(init.credentials).toBe('include')
    expect(init.headers).toEqual({})
    expect(init.body).toBeUndefined()
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('puts the defined query values in the url and skips null and undefined', async () => {
    const { http } = await load()
    fetchMock.mockResolvedValue(json(200, []))

    await http.get('/clients', { query: { name: 'a b', page: 0, archived: false, none: null, missing: undefined } })

    const { url } = sent()
    const params = new URL(url).searchParams
    expect(Object.fromEntries(params)).toEqual({ name: 'a b', page: '0', archived: 'false' })
  })

  it.each([
    ['post', 'POST'],
    ['put', 'PUT'],
    ['patch', 'PATCH'],
    ['delete', 'DELETE'],
  ] as const)('sends a %s with its JSON body', async (name, method) => {
    const { http } = await load()
    fetchMock.mockResolvedValue(json(200, { id: 'x' }))

    expect(await http[name]('/things', { a: 1 })).toEqual({ id: 'x' })

    const { url, init } = sent()
    expect(url).toBe(`${ORIGIN}/api/things`)
    expect(init.method).toBe(method)
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(init.body).toBe('{"a":1}')
  })

  it.each(['post', 'put', 'patch', 'delete'] as const)('sends a %s without body', async (name) => {
    const { http } = await load()
    fetchMock.mockResolvedValue(bare(200, ''))

    expect(await http[name]('/things')).toBeUndefined()

    const { init } = sent()
    expect(init.headers).toEqual({})
    expect(init.body).toBeUndefined()
  })

  it('sends a falsy body as JSON', async () => {
    const { http } = await load()
    fetchMock.mockResolvedValue(bare(200, ''))

    await http.post('/things', null)

    const { init } = sent()
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(init.body).toBe('null')
  })

  it('resolves a path from the server root against the origin of VITE_API_URL', async () => {
    const { http } = await load('https://api.test/v1')
    fetchMock.mockImplementation(() => Promise.resolve(text(200, 'ok')))

    await http.get('/public/uploaded-files/a.png', { fromServerRoot: true, query: { v: 2 } })
    await http.get('/clients')

    expect(sent(0).url).toBe('https://api.test/public/uploaded-files/a.png?v=2')
    expect(sent(1).url).toBe('https://api.test/v1/clients')
  })

  it('falls back to the page origin for the server root without VITE_API_URL', async () => {
    const { http } = await load('')
    fetchMock.mockImplementation(() => Promise.resolve(text(200, 'ok')))

    await http.get('/public/a.png', { fromServerRoot: true })

    expect(sent().url).toBe(`${ORIGIN}/public/a.png`)
  })
})

describe('http responses', () => {
  it('parses JSON by content type, whatever its parameters', async () => {
    const { http } = await load()
    fetchMock.mockResolvedValue(json(200, [1, 2]))
    expect(await http.get('/a')).toEqual([1, 2])
  })

  it('returns the text of a non-JSON response', async () => {
    const { http } = await load()
    fetchMock.mockResolvedValue(text(200, '{"not":"parsed"}'))
    expect(await http.get('/a')).toBe('{"not":"parsed"}')
  })

  it('returns the text of a response without content type', async () => {
    const { http } = await load()
    fetchMock.mockResolvedValue(bare(200, 'plain'))
    expect(await http.get('/a')).toBe('plain')
  })

  it('returns undefined for an empty body', async () => {
    const { http } = await load()
    fetchMock.mockResolvedValue(new Response('', { status: 200 }))
    expect(await http.get('/a')).toBeUndefined()
  })

  it('throws an HttpError with the status and the parsed body of a failure', async () => {
    const { http, HttpError } = await load()
    fetchMock.mockResolvedValue(json(422, { message: 'bad', code: 'x' }))

    const error = await http.get('/a').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(HttpError)
    expect(error).toMatchObject({
      message: 'Request failed with status code 422',
      status: 422,
      data: { message: 'bad', code: 'x' },
    })
  })

  it('throws an HttpError without data for an empty failure body', async () => {
    const { http } = await load()
    fetchMock.mockResolvedValue(bare(500, ''))

    const error = await http.get('/a').catch((e: unknown) => e)

    expect(error).toMatchObject({ status: 500, data: undefined })
  })

  it('throws an HttpError without status when no response arrives', async () => {
    const { http, HttpError } = await load()
    fetchMock.mockRejectedValue(new TypeError('fetch failed'))

    const error = await http.get('/a').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(HttpError)
    expect(error).toMatchObject({ message: 'Network Error', status: undefined })
  })

  it('reports a timeout', async () => {
    const { http, HttpError } = await load()
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort())
    fetchMock.mockRejectedValue(new DOMException('aborted', 'TimeoutError'))

    const error = await http.get('/a').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(HttpError)
    expect(error).toMatchObject({ message: 'timeout of 30000ms exceeded', status: undefined })
  })

  it('lets the abort of the caller through untouched, and cancels the request with it', async () => {
    const { http } = await load()
    const controller = new AbortController()
    const abortError = new DOMException('The operation was aborted.', 'AbortError')
    fetchMock.mockImplementation((_url: URL, init: RequestInit) => {
      controller.abort()
      expect(init.signal?.aborted).toBe(true)
      return Promise.reject(abortError)
    })

    const error = await http.get('/a', { signal: controller.signal }).catch((e: unknown) => e)

    expect(error).toBe(abortError)
  })

  it('sends a signal that is not aborted while the caller does not abort', async () => {
    const { http } = await load()
    const controller = new AbortController()
    fetchMock.mockImplementation(() => Promise.resolve(text(200, 'ok')))

    await http.get('/a', { signal: controller.signal })

    const { signal } = sent().init
    expect(signal?.aborted).toBe(false)
    controller.abort()
    expect(signal?.aborted).toBe(true)
  })
})

describe('http session', () => {
  it('replays a request after a 401 once the user signed in again', async () => {
    const { http, setReauthenticate } = await load()
    const reauthenticate = vi.fn<Reauthenticate>().mockResolvedValue(true)
    setReauthenticate(reauthenticate)
    fetchMock.mockResolvedValueOnce(json(401, {})).mockResolvedValueOnce(json(200, { ok: true }))

    expect(await http.post('/a', { x: 1 })).toEqual({ ok: true })

    expect(reauthenticate).toHaveBeenCalledOnce()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('does not prompt for a 401 of a request without session', async () => {
    const { http, setReauthenticate } = await load()
    const reauthenticate = vi.fn<Reauthenticate>().mockResolvedValue(true)
    setReauthenticate(reauthenticate)
    fetchMock.mockResolvedValue(json(401, { message: 'refused' }))

    const error = await http.post('/authenticate', { x: 1 }, { withoutSession: true }).catch((e: unknown) => e)

    expect(error).toMatchObject({ status: 401, data: { message: 'refused' } })
    expect(reauthenticate).not.toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('still sends a request with empty options', async () => {
    const { http } = await load()
    fetchMock.mockResolvedValue(json(200, 1))
    expect(await http.get('/a', {})).toBe(1)
  })
})

describe('http.getBlob', () => {
  const file = (disposition: string | null) =>
    new Response('content', disposition === null ? {} : { headers: { 'Content-Disposition': disposition } })

  const download = async (disposition: string | null) => {
    const { http } = await load()
    fetchMock.mockResolvedValue(file(disposition))
    return http.getBlob('/files/1', { query: { v: 1 } })
  }

  it('returns the blob and sends a GET', async () => {
    const { blob } = await download('attachment; filename="x.csv"')

    expect(await blob.text()).toBe('content')
    const { url, init } = sent()
    expect(url).toBe(`${ORIGIN}/api/files/1?v=1`)
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
  })

  it.each([
    ['quoted', 'attachment; filename="x.csv"', 'x.csv'],
    ['quoted with spaces around the equal sign', 'attachment; filename = "my file.csv" ; size=1', 'my file.csv'],
    ['quoted with trailing space', 'attachment; filename="x.csv "', 'x.csv'],
    ['unquoted', 'attachment; filename=x.csv', 'x.csv'],
    ['unquoted with trailing space', 'attachment; filename=x.csv ; size=1', 'x.csv'],
    ['upper case', 'attachment; FILENAME="x.csv"', 'x.csv'],
    ['RFC 5987', "attachment; filename*=UTF-8''na%C3%AFve%20x.csv", 'naïve x.csv'],
    ['RFC 5987 with spaces', "attachment; filename* = UTF-8''a.csv ; size=1", 'a.csv'],
    ['RFC 5987 over the plain name', `attachment; filename="fallback.csv"; filename*=UTF-8''r%C3%A9el.csv`, 'réel.csv'],
    ['RFC 5987 with quotes in the name', "attachment; filename*=UTF-8''it''s.csv", "it''s.csv"],
    ['RFC 5987 without charset', "attachment; filename*=''x.csv", 'x.csv'],
  ])('reads the filename, %s', async (_label, disposition, filename) => {
    expect((await download(disposition)).filename).toBe(filename)
  })

  it.each([
    ['no header', null],
    ['no filename', 'attachment'],
    ['an empty header', ''],
  ])('has no filename: %s', async (_label, disposition) => {
    expect((await download(disposition)).filename).toBeUndefined()
  })

  it('throws an HttpError on a failure', async () => {
    const { http } = await load()
    fetchMock.mockResolvedValue(json(404, { message: 'gone' }))

    const error = await http.getBlob('/files/1').catch((e: unknown) => e)

    expect(error).toMatchObject({ status: 404, data: { message: 'gone' } })
  })

  it('replays after a 401', async () => {
    const { http, setReauthenticate } = await load()
    setReauthenticate(() => Promise.resolve(true))
    fetchMock.mockResolvedValueOnce(json(401, {})).mockResolvedValueOnce(file('attachment; filename=a.csv'))

    expect((await http.getBlob('/files/1')).filename).toBe('a.csv')
  })
})

describe('http.upload', () => {
  class FakeXhr {
    static instances: FakeXhr[] = []
    upload: { onprogress?: (event: { lengthComputable: boolean; loaded: number; total: number }) => void } = {}
    onload?: () => void
    onerror?: () => void
    onabort?: () => void
    withCredentials = false
    status = 0
    responseText = ''
    contentType: string | null = null
    opened?: [string, string]
    body?: FormData
    abort = vi.fn()
    getResponseHeader = vi.fn((name: string) => (name === 'Content-Type' ? this.contentType : null))
    constructor() {
      FakeXhr.instances.push(this)
    }
    open(method: string, url: URL) {
      this.opened = [method, String(url)]
    }
    send(body: FormData) {
      this.body = body
    }
    reply(status: number, responseText: string, contentType: string | null = 'application/json') {
      this.status = status
      this.responseText = responseText
      this.contentType = contentType
      this.onload?.()
    }
  }

  const picture = new File(['bytes'], 'a.png', { type: 'image/png' })

  beforeEach(() => {
    FakeXhr.instances = []
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
  })

  const lastXhr = () => FakeXhr.instances[FakeXhr.instances.length - 1]

  it('sends the file as multipart in a PUT with the session cookie', async () => {
    const { http } = await load()
    const promise = http.upload<{ id: string }>('/files/1', picture)
    const xhr = lastXhr()

    expect(xhr.opened).toEqual(['PUT', `${ORIGIN}/api/files/1`])
    expect(xhr.withCredentials).toBe(true)
    expect(xhr.body?.get('file')).toBe(picture)

    xhr.reply(200, '{"id":"f1"}')
    expect(await promise).toEqual({ id: 'f1' })
  })

  it('reports the fraction sent, only when the total is known', async () => {
    const { http } = await load()
    const onProgress = vi.fn()
    const promise = http.upload('/files/1', picture, { onProgress })
    const xhr = lastXhr()

    xhr.upload.onprogress?.({ lengthComputable: false, loaded: 1, total: 4 })
    expect(onProgress).not.toHaveBeenCalled()
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 })
    expect(onProgress).toHaveBeenCalledExactlyOnceWith(0.25)

    xhr.reply(200, '')
    await promise
  })

  it('ignores progress without a listener', async () => {
    const { http } = await load()
    const promise = http.upload('/files/1', picture)
    const xhr = lastXhr()

    expect(() => xhr.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 })).not.toThrow()

    xhr.reply(200, '')
    await promise
  })

  it.each([200, 204, 299])('resolves on status %i', async (status) => {
    const { http } = await load()
    const promise = http.upload('/files/1', picture)
    lastXhr().reply(status, '', null)
    expect(await promise).toBeUndefined()
  })

  it('resolves with the text of a non-JSON response', async () => {
    const { http } = await load()
    const promise = http.upload('/files/1', picture)
    lastXhr().reply(200, '{"a":1}', 'text/plain')
    expect(await promise).toBe('{"a":1}')
  })

  it.each([199, 300, 413, 500])('rejects with an HttpError on status %i', async (status) => {
    const { http, HttpError } = await load()
    const promise = http.upload('/files/1', picture)
    lastXhr().reply(status, '{"message":"no"}')

    const error = await promise.catch((e: unknown) => e)

    expect(error).toBeInstanceOf(HttpError)
    expect(error).toMatchObject({
      message: `Request failed with status code ${status}`,
      status,
      data: { message: 'no' },
    })
  })

  it('rejects with a network error', async () => {
    const { http, HttpError } = await load()
    const promise = http.upload('/files/1', picture)
    lastXhr().onerror?.()

    const error = await promise.catch((e: unknown) => e)

    expect(error).toBeInstanceOf(HttpError)
    expect(error).toMatchObject({ message: 'Network Error', status: undefined })
  })

  it('aborts the request once when the signal aborts, and rejects with an AbortError', async () => {
    const { http } = await load()
    const controller = new AbortController()
    const promise = http.upload('/files/1', picture, { signal: controller.signal })
    const xhr = lastXhr()
    xhr.abort.mockImplementation(() => xhr.onabort?.())

    controller.abort()

    const error = await promise.catch((e: unknown) => e)
    expect(error).toBeInstanceOf(DOMException)
    expect(error).toMatchObject({ name: 'AbortError', message: 'The upload was aborted.' })
    expect(xhr.abort).toHaveBeenCalledOnce()
  })

  it('stops listening to the signal after its first abort', async () => {
    const { http } = await load()
    const signal = new EventTarget() as AbortSignal
    const promise = http.upload('/files/1', picture, { signal })
    const xhr = lastXhr()

    signal.dispatchEvent(new Event('abort'))
    signal.dispatchEvent(new Event('abort'))

    expect(xhr.abort).toHaveBeenCalledOnce()
    xhr.reply(200, '')
    await promise
  })

  it('restarts from zero after a 401 and the user signed in again', async () => {
    const { http, setReauthenticate } = await load()
    setReauthenticate(() => Promise.resolve(true))
    const promise = http.upload('/files/1', picture)
    lastXhr().reply(401, '{}')

    await vi.waitFor(() => expect(FakeXhr.instances).toHaveLength(2))
    lastXhr().reply(200, '{"id":"f1"}')

    expect(await promise).toEqual({ id: 'f1' })
  })
})
