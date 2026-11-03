import fastifyStatic from '@fastify/static'
import type { FastifyInstance } from 'fastify'
import { sep } from 'node:path'
import { routeNotFound } from './errors'

/** Stored file contents: an API route (authenticated, 12.8), never the SPA. */
export const UPLOADED_FILES_PREFIX = '/public/uploaded-files'

const isUnder = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`)

/** A last segment with an extension (`/favicon.ico`, `/old-chunk.js`): a file, never a client route. */
const FILE_NAME = /\/[^/]*\.[^/]+$/

/**
 * Serves the frontend build (`STATIC_DIR`): hashed assets cached for good, everything else revalidated. Any other GET
 * outside the API, the uploaded files and the assets, without a file extension, gets `index.html` (SPA fallback: the
 * client router takes over).
 */
export const registerStatic = (app: FastifyInstance, root: string, apiPrefix: string) => {
  void app.register(fastifyStatic, {
    root,
    cacheControl: false,
    setHeaders: (reply, path) => {
      const hashed = path.includes(`${sep}assets${sep}`)
      reply.header('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache')
    },
  })
  app.setNotFoundHandler((request, reply) => {
    const path = request.url.split('?', 1)[0]
    const spaRoute =
      (request.method === 'GET' || request.method === 'HEAD') &&
      !isUnder(path, apiPrefix) &&
      !isUnder(path, UPLOADED_FILES_PREFIX) &&
      // A missing file (a stale chunk after a deploy) must fail, not load the page as JavaScript.
      !isUnder(path, '/assets') &&
      !FILE_NAME.test(path)
    return spaRoute ? reply.sendFile('index.html') : routeNotFound(reply)
  })
}
