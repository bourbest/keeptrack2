import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { currentUser, notBlocked } from '../auth/guards'
import { codecs } from '../db/codecs'
import { findPage, idsFromBody, pageOptions, zBooleanParam } from '../lists'

const listQuerySchema = z.looseObject({
  isRead: zBooleanParam,
  // Created after it (the old `NotificationRepository.convertFilters`).
  fromDate: z
    .string()
    .refine((value) => !Number.isNaN(new Date(value).getTime()), 'date')
    .transform((value) => new Date(value))
    .optional(),
})

/**
 * The signed-in user's notifications, every account: read (archived ones never, those of a blocked client file left
 * out) and deleted, which is how they are marked as read (as before). Another user's are never read nor deleted.
 */
export const notificationRoutes = (scope: FastifyInstance, _options: unknown, done: () => void) => {
  const app = scope.withTypeProvider<ZodTypeProvider>()
  const { notifications } = app.collections

  app.get('/notifications', { schema: { querystring: listQuerySchema } }, async (request) => {
    const user = currentUser(request)
    const { isRead, fromDate } = request.query
    const filter = {
      $and: [
        {
          userId: user._id,
          isArchived: false,
          ...(isRead !== undefined && { isRead }),
          ...(fromDate && { createdOn: { $gt: fromDate } }),
        },
        notBlocked(user),
      ],
    }
    return findPage(notifications, filter, pageOptions(request.query), codecs.notifications.fromDb)
  })

  app.delete('/notifications', async (request, reply) => {
    const user = currentUser(request)
    await notifications.deleteMany({ _id: { $in: idsFromBody(request.body) }, userId: user._id })
    return reply.status(204).send()
  })

  done()
}
