import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { assertNotBlocked, currentUser, notBlocked, requirePermission } from '../auth/guards'
import { codecs } from '../db/codecs'
import type { ClientFeedSubscriptionDoc } from '../db/collections'
import { toDate, zObjectId } from '../db/convert'
import { badRequest, isDuplicateKey } from '../errors'
import { archivedFilter, findPage, idsFromBody, pageOptions, zBooleanParam } from '../lists'

const listQuerySchema = z.looseObject({ clientId: zObjectId.optional(), isArchived: zBooleanParam })

// The subscriber is the signed-in user: a `userId` in the body (the frontend sends it, as the old schema required) is
// ignored. `fromDate` is required and stored, never used (backend.md [7], postponed).
const subscriptionSchema = z.object({ clientId: zObjectId, fromDate: z.string() })

// The mock's message, plus the code of the unique index (`userId`, `clientId`).
const alreadySubscribed = () => badRequest('Already subscribed', { code: 'duplicateKey' })

/**
 * The signed-in user's subscriptions to client files (`clientFiles.readContent`): followers are notified of what
 * happens on the file. Another user's subscription is never read nor deleted. `/client-feed-subscriptions/:id`
 * (GET, PUT) is not ported: the frontend does not use it.
 */
export const subscriptionRoutes = (scope: FastifyInstance, _options: unknown, done: () => void) => {
  const app = scope.withTypeProvider<ZodTypeProvider>()
  const { collections } = app
  const subscriptions = collections.clientFeedSubscriptions
  app.addHook('preValidation', requirePermission('clientFiles.readContent'))

  app.get('/client-feed-subscriptions', { schema: { querystring: listQuerySchema } }, async (request) => {
    const user = currentUser(request)
    const { clientId, isArchived } = request.query
    const filter = {
      $and: [{ userId: user._id, ...archivedFilter({ isArchived }), ...(clientId && { clientId }) }, notBlocked(user)],
    }
    return findPage(subscriptions, filter, pageOptions(request.query), codecs.clientFeedSubscriptions.fromDb)
  })

  app.post('/client-feed-subscriptions', { schema: { body: subscriptionSchema } }, async (request) => {
    const user = currentUser(request)
    const { clientId, fromDate } = request.body
    assertNotBlocked(user, clientId)
    if (!(await collections.clientFiles.findOne({ _id: clientId }, { projection: { _id: 1 } }))) {
      throw badRequest('Client does not exist')
    }
    if (await subscriptions.findOne({ userId: user._id, clientId }, { projection: { _id: 1 } })) {
      throw alreadySubscribed()
    }
    const now = new Date()
    const subscription: ClientFeedSubscriptionDoc = {
      _id: new ObjectId(),
      clientId,
      userId: user._id,
      fromDate: toDate(fromDate),
      isArchived: false,
      createdOn: now,
      modifiedOn: now,
    }
    try {
      await subscriptions.insertOne(subscription)
    } catch (error) {
      // Subscribed by a concurrent request since the check.
      if (isDuplicateKey(error)) throw alreadySubscribed()
      throw error
    }
    return codecs.clientFeedSubscriptions.fromDb(subscription)
  })

  // The user's own only; their notifications about these client files go with them (backend.md [7]).
  app.delete('/client-feed-subscriptions', async (request, reply) => {
    const user = currentUser(request)
    const filter = { _id: { $in: idsFromBody(request.body) }, userId: user._id }
    const unfollowed = await subscriptions.find(filter, { projection: { clientId: 1 } }).toArray()
    if (unfollowed.length === 0) return reply.status(204).send()
    await collections.notifications.deleteMany({
      userId: user._id,
      clientId: { $in: unfollowed.map(({ clientId }) => clientId) },
    })
    await subscriptions.deleteMany({ _id: { $in: unfollowed.map(({ _id }) => _id) } })
    return reply.status(204).send()
  })

  done()
}
