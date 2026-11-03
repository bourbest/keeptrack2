import { validateValues } from '@keeptrack/shared/document-validation'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import {
  assertNotBlocked,
  assertPermission,
  currentUser,
  notBlocked,
  requirePermission,
  withoutBlocked,
} from '../auth/guards'
import { codecs } from '../db/codecs'
import type { ClientFileDoc, Collections } from '../db/collections'
import { valuesToDb } from '../db/convert'
import { badRequest, notFound } from '../errors'
import { archivedFilter, findPage, idsFromBody, pageOptions, setArchived, startsWith, zBooleanParam } from '../lists'
import { sanitizeRichTextValues } from '../sanitize-html'
import { idParams } from '../schemas'
import { deleteClientFiles } from './cascade'
import { clientForm, clientTypeLabels, clientWithType } from './client-type'
import { purgeCandidates } from './purge'

const SORTS = { fullname: 'fullName' }

const listQuerySchema = z.looseObject({ contains: z.string().optional(), isArchived: zBooleanParam })

// The client form's values, flat at the root as the old server stored them: validated against the form, not here.
const clientSchema = z.looseObject({})

type ClientBody = z.output<typeof clientSchema>

const INVALID_CLIENT = 'Document does not respect Form Schema'

// Metadata the server keeps (`createdOn`, `isArchived`: archive / restore, `acceptPublipostageModifiedOn`) or
// computes (`clientType`, `fullName`): never written from the body.
const NOT_VALUES = new Set([
  'id',
  '_id',
  'isArchived',
  'createdOn',
  'modifiedOn',
  'acceptPublipostageModifiedOn',
  'clientType',
  'fullName',
])

/** A field name Mongo would read as an operator or a path. */
const isStorableKey = (key: string) => !key.startsWith('$') && !key.includes('.')

/**
 * The client form's values of a body, validated against the form first (`shared/`, as the mock: 400 by field), its
 * `date` fields as `Date`, its rich text sanitized. Unknown fields are kept (stored as sent, as before). Then what the
 * storage needs: names as text (`fullName`), field names Mongo would not read as operators or paths.
 */
const clientValues = async (collections: Collections, body: ClientBody) => {
  const values = Object.fromEntries(Object.entries(body).filter(([key]) => !NOT_VALUES.has(key)))
  const { fields } = await clientForm(collections)
  const validated = validateValues({ fields }, values)
  const errors: Record<string, string> = {}
  for (const name of ['firstName', 'lastName']) if (typeof validated[name] !== 'string') errors[name] = 'required'
  for (const key of Object.keys(validated)) if (!isStorableKey(key)) errors[key] = 'invalidKey'
  if (Object.keys(errors).length) throw badRequest(INVALID_CLIENT, { errors })
  return sanitizeRichTextValues(fields, valuesToDb(fields, validated)) as ClientBody & {
    firstName: string
    lastName: string
  }
}

interface ClientRoutesOptions {
  /** Where the uploaded files' contents are (`UPLOAD_ROOT`): deleted with their client file. */
  uploadRoot: string
}

/**
 * Client files (`clientFiles.access`; a name search, every account), the user's followed ones, the purge
 * (`clientFiles.purge`). Blocked files: absent from lists, 403 by id, left out of batches.
 */
export const clientRoutes =
  ({ uploadRoot }: ClientRoutesOptions) =>
  (scope: FastifyInstance, _options: unknown, done: () => void) => {
    const app = scope.withTypeProvider<ZodTypeProvider>()
    const { collections } = app
    const { clientFiles } = collections
    const access = { preValidation: requirePermission('clientFiles.access') }
    const purge = { preValidation: requirePermission('clientFiles.purge') }

    // A search (`contains` not blank) is open to every account: quick entry picks the client file of a document.
    app.get('/client-files', { schema: { querystring: listQuerySchema } }, async (request) => {
      const user = currentUser(request)
      const { contains, isArchived } = request.query
      if (!contains?.trim()) assertPermission(user, 'clientFiles.access')
      const filter = {
        ...archivedFilter({ isArchived }),
        ...startsWith('fullName', contains),
        ...notBlocked(user, '_id'),
      }
      const labels = await clientTypeLabels(collections)
      return findPage(clientFiles, filter, pageOptions(request.query, SORTS), (client) =>
        clientWithType(client, labels),
      )
    })

    app.post('/client-files', { ...access, schema: { body: clientSchema } }, async (request) => {
      const values = await clientValues(collections, request.body)
      const now = new Date()
      const client = codecs.clientFiles.toDb({
        ...values,
        id: new ObjectId(),
        isArchived: false,
        createdOn: now,
        modifiedOn: now,
        acceptPublipostageModifiedOn: values.acceptPublipostage ? now : null,
      }) as ClientFileDoc
      await clientFiles.insertOne(client)
      return codecs.clientFiles.fromDb(client)
    })

    app.post('/client-files/archive', access, async (request, reply) => {
      const ids = withoutBlocked(currentUser(request), idsFromBody(request.body))
      await setArchived(clientFiles, ids, true)
      // Nobody follows an archived client file (as before); its notifications go with the subscriptions (backend.md
      // [7]).
      await collections.notifications.deleteMany({ clientId: { $in: ids } })
      await collections.clientFeedSubscriptions.deleteMany({ clientId: { $in: ids } })
      return reply.status(204).send()
    })

    app.post('/client-files/restore', access, async (request, reply) => {
      await setArchived(clientFiles, withoutBlocked(currentUser(request), idsFromBody(request.body)), false)
      return reply.status(204).send()
    })

    app.delete('/client-files', access, async (request, reply) => {
      const ids = withoutBlocked(currentUser(request), idsFromBody(request.body))
      await deleteClientFiles({ collections, uploadRoot, log: request.log }, ids)
      return reply.status(204).send()
    })

    app.get('/client-files/:id', { ...access, schema: { params: idParams } }, async (request) => {
      assertNotBlocked(currentUser(request), request.params.id)
      const client = await clientFiles.findOne({ _id: request.params.id })
      if (!client) throw notFound()
      return codecs.clientFiles.fromDb(client)
    })

    app.put('/client-files/:id', { ...access, schema: { params: idParams, body: clientSchema } }, async (request) => {
      const { id } = request.params
      assertNotBlocked(currentUser(request), id)
      const stored = await clientFiles.findOne({ _id: id }, { projection: { acceptPublipostage: 1 } })
      if (!stored) throw notFound()
      const values = await clientValues(collections, request.body)
      const now = new Date()
      // The body's fields only: a stored field it leaves out stays (the old `replaceOne` erased it).
      const changes = codecs.clientFiles.toDb({
        ...values,
        modifiedOn: now,
        ...(values.acceptPublipostage !== stored.acceptPublipostage && { acceptPublipostageModifiedOn: now }),
      })
      const client = await clientFiles.findOneAndUpdate({ _id: id }, { $set: changes }, { returnDocument: 'after' })
      if (!client) throw notFound()
      return codecs.clientFiles.fromDb(client)
    })

    app.get('/purge-client-files', purge, async () => purgeCandidates(collections))

    // The candidates are computed again and deleted (as before: not the ids the user confirmed, backend.md [10]).
    app.post('/purge-client-files', purge, async (request) => {
      const candidates = await purgeCandidates(collections)
      const ids = candidates.map(({ id }) => new ObjectId(id))
      await deleteClientFiles({ collections, uploadRoot, log: request.log }, ids)
      return candidates
    })

    // The client files the user follows, with their type label; every account (its own subscriptions).
    app.get('/my-clients', async (request) => {
      const user = currentUser(request)
      const subscriptions = await collections.clientFeedSubscriptions
        .find({ userId: user._id }, { projection: { clientId: 1 } })
        .toArray()
      if (subscriptions.length === 0) return []
      const [clients, labels] = await Promise.all([
        clientFiles
          .find({ $and: [{ _id: { $in: subscriptions.map(({ clientId }) => clientId) } }, notBlocked(user, '_id')] })
          .toArray(),
        clientTypeLabels(collections),
      ])
      return clients.map((client) => clientWithType(client, labels))
    })

    done()
  }
