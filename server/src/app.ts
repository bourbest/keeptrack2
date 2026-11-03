import fastifyCookie from '@fastify/cookie'
import fastifyHelmet from '@fastify/helmet'
import fastifyRateLimit from '@fastify/rate-limit'
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest, LogController } from 'fastify'
import { serializerCompiler, validatorCompiler, type ZodTypeProvider } from 'fastify-type-provider-zod'
import { apiRoutes } from './api'
import { createSessions } from './auth/session'
import type { Config } from './config'
import { registerMongo } from './db/mongo'
import { errorHandler, routeNotFound } from './errors'
import { registerStatic } from './static'
import { uploadedFileContentRoutes } from './uploaded-files/content'

/** The API prefix: every route of the contract lives under it. */
export const API_PREFIX = '/api'

const ONE_YEAR = 31_536_000

/** HTTPS_ONLY: TLS ends at the proxy (TRUST_PROXY), which tells the original protocol. */
const redirectToHttps = (app: FastifyInstance) => {
  app.addHook('onRequest', async (request, reply) => {
    if (request.protocol === 'https') return
    const status = request.method === 'GET' || request.method === 'HEAD' ? 301 : 308
    await reply.redirect(`https://${request.host}${request.url}`, status)
  })
}

/**
 * TRUST_PROXY: the last `hops` addresses (the socket's, then `X-Forwarded-For` from the right) are proxies; the client
 * is the next one. Never `true` (the leftmost entry, written by the client: the sign-in's rate limit would be
 * bypassed), and not Fastify's number, which since 5.12 trusts nothing. Assumes only the proxy reaches the server.
 */
const trustedHops = (hops: number) => (hops > 0 ? (_address: string, hop: number) => hop < hops : false)

/** One log line per request, when it completes (Fastify logs two by default). */
class RequestLog extends LogController {
  override incomingRequest() {}

  override requestCompleted(error: Error | null | undefined, request: FastifyRequest, reply: FastifyReply) {
    const line = {
      method: request.method,
      url: request.url,
      status: reply.statusCode,
      ms: Math.round(reply.elapsedTime),
    }
    if (error) reply.log.error({ ...line, err: error }, 'request errored')
    else reply.log.info(line, 'request')
  }
}

/** The API server, not listening yet: `listen()` it, or `inject()` requests (tests). Closing it closes Mongo. */
export const buildApp = (config: Config) => {
  const app = Fastify({
    logger: { level: config.logLevel },
    logController: new RequestLog(),
    trustProxy: trustedHops(config.trustProxy),
    // Express ignored a trailing slash.
    routerOptions: { ignoreTrailingSlash: true },
  }).withTypeProvider<ZodTypeProvider>()

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  app.setErrorHandler(errorHandler)
  if (config.httpsOnly) redirectToHttps(app)

  // No CSP yet: Emotion injects inline styles. HSTS only when the site is HTTPS.
  void app.register(fastifyHelmet, {
    contentSecurityPolicy: false,
    hsts: config.httpsOnly ? { maxAge: ONE_YEAR, includeSubDomains: true } : false,
  })
  void app.register(fastifyCookie)
  // Only the routes that ask for it (`config: { rateLimit }`): the sign-in.
  void app.register(fastifyRateLimit, { global: false })
  registerMongo(app, { url: config.mongoUrl, dbName: config.mongoDb })

  app.decorateRequest('user', null)
  const sessions = createSessions(config)
  void app.register(apiRoutes(config, sessions), { prefix: API_PREFIX })
  // Outside `/api` (the stored `uri`s), with a session of its own; never the static files nor the SPA fallback.
  void app.register(uploadedFileContentRoutes(sessions, { uploadRoot: config.uploadRoot }))

  if (config.staticDir) registerStatic(app, config.staticDir, API_PREFIX)
  else app.setNotFoundHandler((_request, reply) => routeNotFound(reply))

  return app
}

export type App = ReturnType<typeof buildApp>
