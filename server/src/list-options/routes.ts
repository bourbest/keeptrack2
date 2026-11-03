import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { codecs } from '../db/codecs'
import { findPage, pageOptions } from '../lists'

/** The option lists (organism roles; `AppRole` is dead data): read only, open to every account. */
export const listOptionRoutes = (scope: FastifyInstance, _options: unknown, done: () => void) => {
  const app = scope.withTypeProvider<ZodTypeProvider>()

  app.get('/list-options', { schema: { querystring: z.looseObject({}) } }, async (request) =>
    findPage(app.collections.listOptions, {}, pageOptions(request.query), codecs.listOptions.fromDb),
  )

  done()
}
