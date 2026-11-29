import { ValidationError } from '@keeptrack/shared/document-validation'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { type App, buildApp } from './app'
import { zObjectId } from './db/convert'
import { badRequest, HttpError } from './errors'
import { requiredText } from './schemas'
import { testConfig, setupTestApp } from './testing/test-app'

describe('buildApp', () => {
  const app = setupTestApp()

  it('connects to Mongo when ready, a MongoDB 4.0 as production', async () => {
    await expect(app().db.command({ buildInfo: 1 })).resolves.toMatchObject({ ok: 1, version: '4.0.28' })
  })

  it('answers an unknown API route with a JSON 404', async () => {
    const response = await app().inject({ method: 'GET', url: '/api/nothing-here' })
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ message: 'Not found' })
  })

  it('sets the helmet headers, without CSP nor HSTS over HTTP', async () => {
    const response = await app().inject({ method: 'GET', url: '/api/nothing-here' })
    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers['content-security-policy']).toBeUndefined()
    expect(response.headers['strict-transport-security']).toBeUndefined()
  })
})

describe('errors', () => {
  let app: App
  beforeAll(async () => {
    app = buildApp(testConfig())
    app.get('/api/http-error', () => {
      throw badRequest('Invalid password', { code: 'invalidPassword' })
    })
    app.get('/api/forbidden', () => {
      throw new HttpError(403, 'Access denied')
    })
    app.get('/api/validation-error', () => {
      throw new ValidationError('Document does not respect Form Schema', { 'values.c5': 'required' })
    })
    app.get('/api/crash', () => {
      throw new Error('secret detail')
    })
    // An error with its own status but not a refusal (3xx, 5xx: `@fastify/error` builds them): its message stays in the log.
    app.get('/api/plugin-crash/:status', { schema: { params: z.object({ status: z.coerce.number() }) } }, (request) => {
      throw Object.assign(new Error('secret plugin detail'), { statusCode: request.params.status })
    })
    app.get('/api/mongo-crash', async () => {
      await app.db.command({ noSuchCommand: 1 })
    })
    // In a plugin, like the modules: the rate limit hooks the routes registered after it.
    void app.register((scope, _options, done) => {
      scope.get('/api/probe-limit', () => ({}))
      done()
    })
    app.get('/api/probe-user', { config: { anonymous: true } }, (request) => ({ user: request.user }))
    app.post('/api/named', { schema: { body: z.object({ name: requiredText }) } }, () => ({}))
    app.post(
      '/api/items/:id',
      {
        schema: {
          params: z.object({ id: zObjectId }),
          body: z.object({ name: z.string(), tags: z.array(z.string()) }),
        },
      },
      (request) => ({ id: request.params.id.toHexString(), name: request.body.name }),
    )
    app.get('/api/items', { schema: { querystring: z.object({ page: z.coerce.number().int() }) } }, () => [])
    app.post('/api/unique', async () => {
      const users = app.db.collection('Unique')
      await users.createIndex({ username: 1 }, { unique: true })
      await users.insertOne({ username: 'same' })
      await users.insertOne({ username: 'same' })
    })
    await app.ready()
  })
  afterAll(async () => {
    await app.db.dropDatabase()
    await app.close()
  })

  it('has no user on a request without a session', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/probe-user' })
    expect(response.json()).toEqual({ user: null })
  })

  it('rate-limits only the routes that ask for it', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/probe-limit' })
    expect(response.statusCode).toBe(200)
    expect(response.headers['x-ratelimit-limit']).toBeUndefined()
  })

  it('answers an HttpError with its status, message and code', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/http-error' })
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ message: 'Invalid password', code: 'invalidPassword' })
    expect((await app.inject({ method: 'GET', url: '/api/forbidden' })).statusCode).toBe(403)
  })

  it("answers shared's ValidationError with a 400 and its errors", async () => {
    const response = await app.inject({ method: 'GET', url: '/api/validation-error' })
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({
      message: 'Document does not respect Form Schema',
      errors: { 'values.c5': 'required' },
    })
  })

  it('answers a zod validation error with a 400 and the errors by path', async () => {
    const id = '5bf88f6c0eb2621ae8703175'
    const valid = await app.inject({ method: 'POST', url: `/api/items/${id}`, payload: { name: 'a', tags: [] } })
    expect(valid.json()).toEqual({ id, name: 'a' })

    const body = await app.inject({ method: 'POST', url: `/api/items/${id}`, payload: { tags: [1] } })
    expect(body.statusCode).toBe(400)
    expect(body.json()).toEqual({
      message: 'Given entity does not respect Schema',
      errors: { name: 'invalid_type', 'tags.0': 'invalid_type' },
    })

    // A malformed id in the path names nothing: 404, as the mock (and before the body is looked at).
    const params = await app.inject({ method: 'POST', url: '/api/items/nope', payload: { tags: [1] } })
    expect(params.statusCode).toBe(404)
    expect(params.json()).toEqual({ message: 'entity not found' })

    // A refinement's message is the error (`required`, `date`, `objectId`…), as the old server and shared's validation.
    const blank = await app.inject({ method: 'POST', url: '/api/named', payload: { name: ' ' } })
    expect(blank.statusCode).toBe(400)
    expect(blank.json()).toEqual({ message: 'Given entity does not respect Schema', errors: { name: 'required' } })

    const query = await app.inject({ method: 'GET', url: '/api/items?page=x' })
    expect(query.statusCode).toBe(400)
    expect(query.json()).toMatchObject({ message: 'Invalid filters parameters' })
  })

  it('answers invalid JSON with a 400', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/items/5bf88f6c0eb2621ae8703175',
      headers: { 'content-type': 'application/json' },
      payload: '{nope',
    })
    expect(response.statusCode).toBe(400)
    expect(Object.keys(response.json())).toEqual(['message'])
  })

  it('answers a duplicate key with a 400 and its code', async () => {
    const response = await app.inject({ method: 'POST', url: '/api/unique' })
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ message: 'Duplicate key', code: 'duplicateKey' })
  })

  it('answers an unexpected error with a 500, never its message nor stack', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/crash' })
    expect(response.statusCode).toBe(500)
    expect(response.json()).toEqual({ message: 'Internal server error' })
  })

  it('answers an error with a status other than 4xx the same way, never its message', async () => {
    for (const status of [302, 500, 503]) {
      const response = await app.inject({ method: 'GET', url: `/api/plugin-crash/${status}` })
      expect(response.statusCode).toBe(500)
      expect(response.json()).toEqual({ message: 'Internal server error' })
    }
  })

  it('answers another Mongo error with a 500, not as a duplicate key', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/mongo-crash' })
    expect(response.statusCode).toBe(500)
    expect(response.json()).toEqual({ message: 'Internal server error' })
  })
})

describe('request log', () => {
  let app: App
  const logs: { level: string; line: Record<string, unknown>; message: string }[] = []
  beforeAll(async () => {
    app = buildApp(testConfig())
    // Records what the request's logger is given (the level is `silent`: nothing is written).
    app.addHook('onRequest', (request, _reply, done) => {
      for (const level of ['info', 'error'] as const) {
        request.log[level] = ((line: Record<string, unknown>, message: string) => {
          logs.push({ level, line, message })
        }) as never
      }
      done()
    })
    // A response that fails to complete (here a failing `onResponse` hook).
    app.addHook('onResponse', (request, _reply, done) => {
      done(request.url === '/api/failing' ? new Error('boom') : undefined)
    })
    app.get('/api/fine', () => ({}))
    app.get('/api/failing', () => ({}))
    await app.ready()
  })
  afterAll(async () => {
    await app.db.dropDatabase()
    await app.close()
  })

  it('logs one line per request, when it completes', async () => {
    logs.length = 0
    await app.inject({ method: 'GET', url: '/api/fine?a=1' })
    expect(logs).toEqual([
      {
        level: 'info',
        line: { method: 'GET', url: '/api/fine?a=1', status: 200, ms: expect.any(Number) as number },
        message: 'request',
      },
    ])
  })

  it('logs a request that errored as an error, with the error', async () => {
    logs.length = 0
    await app.inject({ method: 'GET', url: '/api/failing' })
    expect(logs).toMatchObject([
      {
        level: 'error',
        line: {
          method: 'GET',
          url: '/api/failing',
          status: 200,
          ms: expect.any(Number) as number,
          err: { message: 'boom' },
        },
        message: 'request errored',
      },
    ])
  })
})

describe('log level', () => {
  it('is LOG_LEVEL', async () => {
    const app = buildApp(testConfig({ logLevel: 'warn' }))
    try {
      expect(app.log.level).toBe('warn')
    } finally {
      await app.close()
    }
  })
})

describe('HTTPS_ONLY', () => {
  const app = setupTestApp({ httpsOnly: true, trustProxy: 1 })

  it('redirects HTTP to HTTPS (301 for GET, 308 otherwise)', async () => {
    const get = await app().inject({
      method: 'GET',
      url: '/api/x?a=1',
      headers: { host: 'kt.example.org', 'x-forwarded-proto': 'http' },
    })
    expect(get.statusCode).toBe(301)
    expect(get.headers.location).toBe('https://kt.example.org/api/x?a=1')
    const post = await app().inject({ method: 'POST', url: '/api/x', headers: { 'x-forwarded-proto': 'http' } })
    expect(post.statusCode).toBe(308)
  })

  it('redirects a HEAD with a 301, as a GET', async () => {
    const head = await app().inject({ method: 'HEAD', url: '/api/x', headers: { 'x-forwarded-proto': 'http' } })
    expect(head.statusCode).toBe(301)
  })

  it('sends HSTS over HTTPS', async () => {
    const response = await app().inject({ method: 'GET', url: '/api/x', headers: { 'x-forwarded-proto': 'https' } })
    expect(response.statusCode).toBe(404)
    expect(response.headers['strict-transport-security']).toBe('max-age=31536000; includeSubDomains')
  })
})

describe('STATIC_DIR', () => {
  const staticDir = mkdtempSync(join(tmpdir(), 'kt-static-'))
  mkdirSync(join(staticDir, 'assets'))
  writeFileSync(join(staticDir, 'index.html'), '<!doctype html><title>KeepTrack</title>')
  writeFileSync(join(staticDir, 'assets', 'index-abc123.js'), 'console.log(1)')
  const app = setupTestApp({ staticDir })

  afterAll(() => {
    rmSync(staticDir, { recursive: true, force: true })
  })

  it('serves the hashed assets for good', async () => {
    const response = await app().inject({ method: 'GET', url: '/assets/index-abc123.js' })
    expect(response.statusCode).toBe(200)
    expect(response.body).toBe('console.log(1)')
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable')
  })

  it.each(['/', '/clients/5bf88f6c0eb2621ae8703175', '/login?ret=%2Fclients', '/reports.v2/2024'])(
    'falls back to index.html for %s',
    async (url) => {
      const response = await app().inject({ method: 'GET', url })
      expect(response.statusCode).toBe(200)
      expect(response.body).toContain('<title>KeepTrack</title>')
      expect(response.headers['cache-control']).toBe('no-cache')
    },
  )

  it('answers a HEAD like a GET: the page for a client route, a 404 for the rest', async () => {
    const page = await app().inject({ method: 'HEAD', url: '/clients/5bf88f6c0eb2621ae8703175' })
    expect(page.statusCode).toBe(200)
    expect(page.headers['content-type']).toContain('text/html')
    expect((await app().inject({ method: 'HEAD', url: '/api/unknown' })).statusCode).toBe(404)
  })

  it.each([
    ['GET', '/api/unknown'],
    ['GET', '/api'],
    // Under it, the contents' route (session first: 401, see uploaded-files/content.test.ts).
    ['GET', '/public/uploaded-files'],
    ['GET', '/assets/index-stale99.js'],
    ['GET', '/assets/unknown'],
    ['GET', '/missing-icon.png'],
    ['GET', '/locales/de/translation.json'],
    ['POST', '/clients'],
  ] as const)('answers %s %s with a JSON 404', async (method, url) => {
    const response = await app().inject({ method, url })
    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ message: 'Not found' })
  })
})
