import type { FastifyInstance } from 'fastify'
import { accountRoutes } from './accounts/routes'
import { authRoutes } from './auth/routes'
import type { Sessions } from './auth/session'
import { blockedFileRoutes } from './blocked-files/routes'
import { clientLinkRoutes } from './client-links/routes'
import { clientRoutes } from './clients/routes'
import type { Config } from './config'
import { documentRoutes } from './documents/routes'
import { formShortcutRoutes } from './form-shortcuts/routes'
import { formTemplateRoutes } from './form-templates/routes'
import { listOptionRoutes } from './list-options/routes'
import { notificationRoutes } from './notifications/routes'
import { reportRoutes } from './reports/routes'
import { subscriptionRoutes } from './subscriptions/routes'
import { uploadedFileRoutes } from './uploaded-files/routes'

/**
 * The API's routes, registered under `API_PREFIX`: every one needs a session (401 otherwise) but those declared
 * `config: { anonymous: true }`. One module per domain.
 */
export const apiRoutes = (config: Config, sessions: Sessions) => async (api: FastifyInstance) => {
  api.addHook('onRequest', sessions.requireSession)
  await api.register(authRoutes(sessions, { signInRateLimit: config.signInRateLimit }))
  await api.register(listOptionRoutes)
  await api.register(accountRoutes(sessions))
  await api.register(blockedFileRoutes)
  await api.register(formTemplateRoutes)
  await api.register(formShortcutRoutes)
  await api.register(clientRoutes({ uploadRoot: config.uploadRoot }))
  await api.register(clientLinkRoutes)
  await api.register(subscriptionRoutes)
  await api.register(documentRoutes)
  await api.register(notificationRoutes)
  const maxUploadBytes = Math.floor(config.maxUploadMb * 1024 * 1024)
  await api.register(uploadedFileRoutes({ uploadRoot: config.uploadRoot, maxUploadBytes }))
  await api.register(reportRoutes)
}
