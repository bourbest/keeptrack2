import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { requirePermission } from '../auth/guards'
import { clientTypeLabels, clientWithType } from '../clients/client-type'
import { codecs } from '../db/codecs'
import type { BlockedFileDoc } from '../db/collections'
import { zObjectId } from '../db/convert'
import { badRequest, notFound } from '../errors'
import { idsFromBody } from '../lists'

const userParams = z.object({ userId: zObjectId })

// The account is the URL's: a `userId` in the body (the frontend sends it, as the old schema required) is ignored.
const blockSchema = z.object({ clientId: zObjectId })

/**
 * The client files blocked for an account (`accounts.manage`). Effective for that account at its session's next
 * recheck (`RECHECK_MINUTES`).
 */
export const blockedFileRoutes = (scope: FastifyInstance, _options: unknown, done: () => void) => {
  const app = scope.withTypeProvider<ZodTypeProvider>()
  const { blockedFiles, clientFiles, userAccounts } = app.collections
  app.addHook('preValidation', requirePermission('accounts.manage'))

  // Each with its client file joined (null once deleted), as the old server and the mock.
  app.get('/accounts/:userId/blocked-files', { schema: { params: userParams } }, async (request) => {
    const blocked = await blockedFiles.find({ userId: request.params.userId }).toArray()
    if (blocked.length === 0) return []
    const [clients, labels] = await Promise.all([
      clientFiles.find({ _id: { $in: blocked.map(({ clientId }) => clientId) } }).toArray(),
      clientTypeLabels(app.collections),
    ])
    const clientsById = new Map(clients.map((client) => [String(client._id), client]))
    return blocked.map((file) => {
      const client = clientsById.get(String(file.clientId))
      return { ...codecs.blockedFiles.fromDb(file), client: client ? clientWithType(client, labels) : null }
    })
  })

  app.post(
    '/accounts/:userId/blocked-files',
    { schema: { params: userParams, body: blockSchema } },
    async (request) => {
      const { userId } = request.params
      const { clientId } = request.body
      if (!(await userAccounts.findOne({ _id: userId }, { projection: { _id: 1 } }))) throw notFound()
      if (await blockedFiles.findOne({ userId, clientId }, { projection: { _id: 1 } })) {
        throw badRequest('This client file is already blocked')
      }
      if (!(await clientFiles.findOne({ _id: clientId }, { projection: { _id: 1 } }))) {
        throw badRequest('client does not exist')
      }
      const now = new Date()
      const blocked: BlockedFileDoc = { _id: new ObjectId(), userId, clientId, createdOn: now, modifiedOn: now }
      await blockedFiles.insertOne(blocked)
      return codecs.blockedFiles.fromDb(blocked)
    },
  )

  // Only the URL's account's: an id of another account's blocked file is ignored.
  app.delete('/accounts/:userId/blocked-files', { schema: { params: userParams } }, async (request, reply) => {
    await blockedFiles.deleteMany({ _id: { $in: idsFromBody(request.body) }, userId: request.params.userId })
    return reply.status(204).send()
  })

  done()
}
