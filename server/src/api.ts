import type { FastifyInstance } from 'fastify'
import { authRoutes } from './auth/routes'
import type { Sessions } from './auth/session'

/**
 * The API's routes, registered under `API_PREFIX`: every one needs a session (401 otherwise) but those declared
 * `config: { anonymous: true }`. One module per domain.
 */
export const apiRoutes = (sessions: Sessions) => async (api: FastifyInstance) => {
  api.addHook('onRequest', sessions.requireSession)
  await api.register(authRoutes(sessions))
}
