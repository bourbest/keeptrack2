import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { assertNotBlocked, currentUser, isBlocked, requirePermission } from '../auth/guards'
import { clientTypeLabels, clientWithType } from '../clients/client-type'
import { codecs } from '../db/codecs'
import type { ClientLinkDoc } from '../db/collections'
import { zObjectId } from '../db/convert'
import { badRequest } from '../errors'
import { idsFromBody } from '../lists'
import { deleteNotificationsOf, notifyFollowers } from '../notifications/notify'

const clientParams = z.object({ clientId: zObjectId })

const linkSchema = z.object({ clientId1: zObjectId, clientId2: zObjectId })

/** Either end is `clientId`. */
const linksOf = (clientId: ObjectId) => ({ $or: [{ clientId1: clientId }, { clientId2: clientId }] })

/** A link's end that is not `clientId`. */
const otherEndOf = (clientId: ObjectId) => (link: ClientLinkDoc) =>
  link.clientId1.equals(clientId) ? link.clientId2 : link.clientId1

/** Links between client files (`clientFiles.access`), seen from `:clientId`. */
export const clientLinkRoutes = (scope: FastifyInstance, _options: unknown, done: () => void) => {
  const app = scope.withTypeProvider<ZodTypeProvider>()
  const { collections } = app
  const { clientLinks, clientFiles } = collections
  app.addHook('preValidation', requirePermission('clientFiles.access'))

  // Each link with its other end joined as `client` (with its type label; null once deleted). A link to a client
  // file blocked for the user is left out, as from any list.
  app.get('/client-files/:clientId/client-links', { schema: { params: clientParams } }, async (request) => {
    const user = currentUser(request)
    const { clientId } = request.params
    assertNotBlocked(user, clientId)
    const links = await clientLinks.find(linksOf(clientId)).toArray()
    const otherEnd = otherEndOf(clientId)
    const shown = links.filter((link) => !isBlocked(user, otherEnd(link)))
    if (shown.length === 0) return []
    const [others, labels] = await Promise.all([
      clientFiles.find({ _id: { $in: shown.map(otherEnd) } }).toArray(),
      clientTypeLabels(collections),
    ])
    const othersById = new Map(others.map((client) => [client._id.toHexString(), client]))
    return shown.map((link) => {
      const other = othersById.get(otherEnd(link).toHexString())
      return { ...codecs.clientLinks.fromDb(link), client: other ? clientWithType(other, labels) : null }
    })
  })

  // The mock's checks and messages, in its order; the followers of both ends are notified (but the author).
  app.post(
    '/client-files/:clientId/client-links',
    { schema: { params: clientParams, body: linkSchema } },
    async (request) => {
      const user = currentUser(request)
      const { clientId } = request.params
      const { clientId1, clientId2 } = request.body
      if (clientId1.equals(clientId2)) throw badRequest('Cannot link client file to self')
      for (const end of [clientId1, clientId2]) assertNotBlocked(user, end)
      if (!clientId1.equals(clientId) && !clientId2.equals(clientId)) {
        throw badRequest('The link does not involve this client')
      }
      if ((await clientFiles.countDocuments({ _id: { $in: [clientId1, clientId2] } })) !== 2) {
        throw badRequest('At least one end of the link does not exist')
      }
      // No unique index on `ClientLink` (production has none): checked here, in either direction.
      const existing = await clientLinks.findOne(
        {
          $or: [
            { clientId1, clientId2 },
            { clientId1: clientId2, clientId2: clientId1 },
          ],
        },
        { projection: { _id: 1 } },
      )
      if (existing) throw badRequest('This link already exists')
      const now = new Date()
      const link: ClientLinkDoc = { _id: new ObjectId(), clientId1, clientId2, createdOn: now, modifiedOn: now }
      await clientLinks.insertOne(link)
      for (const end of [clientId1, clientId2]) {
        await notifyFollowers(collections, user._id, { type: 'CLIENT_LINK_CREATED', clientId: end, targetId: link._id })
      }
      return codecs.clientLinks.fromDb(link)
    },
  )

  // Only `:clientId`'s links (the old server ignored it), but those to a file blocked for the user (left out of the
  // list, ignored here as in any batch); their notifications go with them (backend.md [7]).
  app.delete('/client-files/:clientId/client-links', { schema: { params: clientParams } }, async (request, reply) => {
    const user = currentUser(request)
    const { clientId } = request.params
    assertNotBlocked(user, clientId)
    const filter = { $and: [{ _id: { $in: idsFromBody(request.body) } }, linksOf(clientId)] }
    const links = await clientLinks.find(filter).toArray()
    const otherEnd = otherEndOf(clientId)
    const ids = links.filter((link) => !isBlocked(user, otherEnd(link))).map(({ _id }) => _id)
    await deleteNotificationsOf(collections, ids)
    await clientLinks.deleteMany({ _id: { $in: ids } })
    return reply.status(204).send()
  })

  done()
}
