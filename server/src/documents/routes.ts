import { type StoredNode, validateValues } from '@keeptrack/shared/document-validation'
import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import type { SessionUser } from '../auth/session'
import { assertNotBlocked, currentUser, hasPermission, notBlocked } from '../auth/guards'
import { codecs } from '../db/codecs'
import type { ClientDocumentDoc, Collections, DocumentStatus, NotificationType } from '../db/collections'
import { idForms, isObjectIdString, isStorableKey, objectIdOf, valuesToDb, zObjectId } from '../db/convert'
import { badRequest, forbidden, notFound } from '../errors'
import { archivedFilter, findPage, idsFromBody, pageOptions, setArchived, zBooleanParam } from '../lists'
import { notifyFollowers, deleteNotificationsOf } from '../notifications/notify'
import { sanitizeRichTextValues } from '../sanitize-html'
import { idParams } from '../schemas'

const SORTS = { createdon: 'createdOn', documentdate: 'documentDate' }

// The old route's filters (`intervenantId`: a legacy field); ids as ObjectId, as it compared them.
const listQuerySchema = z.looseObject({
  clientId: zObjectId.optional(),
  intervenantId: zObjectId.optional(),
  ownerId: zObjectId.optional(),
  status: z.enum(['DRAFT', 'COMPLETE']).optional(),
  isArchived: zBooleanParam,
})

// Status, date and values are checked against the template in the handler, with the mock's messages and order.
// `clientId` stays a string here: how it is stored depends on the template (`codecs.clientDocuments`).
const documentSchema = z.looseObject({
  formId: zObjectId,
  clientId: z.string().refine(isObjectIdString, 'objectId').nullish(),
  values: z.record(z.string(), z.unknown()).nullish(),
})

type DocumentBody = z.output<typeof documentSchema>

const INVALID_DOCUMENT = 'Document does not respect Form Schema'

// Set by the server: the author and `createdOn` on creation (frozen afterwards), `isArchived` by `DELETE`.
const SERVER_FIELDS = new Set(['id', '_id', 'ownerId', 'authorName', 'authorRole', 'createdOn', 'isArchived'])

type Rights = Pick<ClientDocumentDoc, 'ownerId' | 'formId' | 'status'>

const isAuthor = (user: SessionUser, document: Pick<ClientDocumentDoc, 'ownerId'>) =>
  String(document.ownerId) === user.id

/** Without `clientFiles.readContent`, a user only reads the documents they wrote. */
const canRead = (user: SessionUser, document: Rights) =>
  hasPermission(user, 'clientFiles.readContent') || isAuthor(user, document)

/** A completed evolution note: its author only. Any other document: its author, or whoever manages client files. */
const canWrite = (user: SessionUser, document: Rights) => {
  if (String(document.formId) === EVOLUTIVE_NOTE_FORM_ID && document.status === 'COMPLETE') {
    return isAuthor(user, document)
  }
  return isAuthor(user, document) || hasPermission(user, 'clientFiles.access')
}

const isStatus = (status: unknown): status is DocumentStatus => status === 'DRAFT' || status === 'COMPLETE'

/** The mock's `documentDate` rule: present and a valid date. */
const dateOf = (value: unknown) => {
  if (!value || (typeof value !== 'string' && typeof value !== 'number')) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * The fields a body writes, checked as the mock's `documentFromBody`, in its order: the template exists, the status,
 * the date, a client for a `MANDATORY` template (existing), the client file not blocked, the values against the
 * template (`shared/`, 400 by field; `date` fields as `Date`, rich text sanitized). Unknown fields are kept (as
 * before), the server's are never taken (`SERVER_FIELDS`). `formId`: the template to validate against (on a change,
 * the stored one; the body's on creation).
 */
const documentFromBody = async (
  collections: Collections,
  user: SessionUser,
  body: DocumentBody,
  formId: ObjectId = body.formId,
) => {
  const template = await collections.formTemplates.findOne({ _id: formId })
  if (!template) throw badRequest('Form does not exist')
  const { status } = body
  if (!isStatus(status)) throw badRequest(INVALID_DOCUMENT, { errors: { status: 'oneOf' } })
  const documentDate = dateOf(body.documentDate)
  if (!documentDate) throw badRequest(INVALID_DOCUMENT, { errors: { documentDate: 'required' } })
  const clientId = body.clientId ?? null
  if (template.clientLink === 'MANDATORY') {
    if (!clientId) throw badRequest(INVALID_DOCUMENT, { errors: { clientId: 'required' } })
    const client = await collections.clientFiles.findOne({ _id: new ObjectId(clientId) })
    if (!client) throw badRequest('Client does not exist')
  }
  assertNotBlocked(user, clientId)
  const { fields } = template
  const values = sanitizeRichTextValues(
    fields,
    valuesToDb(fields, validateValues(template, body.values ?? {}, 'values.')),
  )
  const others = Object.fromEntries(Object.entries(body).filter(([key]) => !SERVER_FIELDS.has(key)))
  const invalidKeys = Object.keys(others).filter((key) => !isStorableKey(key))
  if (invalidKeys.length) {
    throw badRequest(INVALID_DOCUMENT, { errors: Object.fromEntries(invalidKeys.map((key) => [key, 'invalidKey'])) })
  }
  return { template, fields: { ...others, formId, clientId, status, documentDate, values } }
}

/**
 * `values` with the stored values of the keys no node of the template holds (fields since removed: the old app kept
 * their values), whatever the body sends for them: the form cannot change them, and JSON would turn a stored `Date`
 * into a string. Other unknown keys of the body are kept as sent.
 */
const withStoredOrphans = (
  fields: readonly StoredNode[],
  values: Record<string, unknown>,
  stored: Record<string, unknown> | undefined,
) => {
  const keys = new Set(fields.map((node) => node.id.split('.')[0]))
  return { ...values, ...Object.fromEntries(Object.entries(stored ?? {}).filter(([key]) => !keys.has(key))) }
}

/**
 * The followers of the document's client file but its author. A `clientId` stored as a string (a template that is not
 * `MANDATORY`) is notified too, as the mock: the old server looked its followers up with the string and found none.
 */
const notifyDocument = async (
  collections: Collections,
  user: SessionUser,
  type: NotificationType,
  document: ClientDocumentDoc,
) => {
  const clientId = objectIdOf(document.clientId)
  if (!clientId) return
  await notifyFollowers(collections, user._id, { type, clientId, targetId: document._id, formId: document.formId })
}

/**
 * Documents filled from a template (evolution notes included). Read: `clientFiles.readContent`, else the user's own
 * only. Created by every account (quick entry); changed or archived by its author or, but for a completed evolution
 * note, `clientFiles.access`. Blocked client files: absent from lists, 403 on their documents.
 */
export const documentRoutes = (scope: FastifyInstance, _options: unknown, done: () => void) => {
  const app = scope.withTypeProvider<ZodTypeProvider>()
  const { collections } = app
  const { clientDocuments } = collections

  app.get('/client-documents', { schema: { querystring: listQuerySchema } }, async (request) => {
    const user = currentUser(request)
    const { clientId, intervenantId, ownerId, status, isArchived } = request.query
    assertNotBlocked(user, clientId)
    // The old `restrictToOwnerWhenUserDoesNotHavePermission`, whose missing `ObjectId` import answered 500.
    const owner = hasPermission(user, 'clientFiles.readContent') ? ownerId : user._id
    const filter = {
      $and: [
        {
          ...archivedFilter({ isArchived }),
          ...(clientId && { clientId: { $in: idForms([clientId]) } }),
          ...(intervenantId && { intervenantId }),
          ...(owner && { ownerId: owner }),
          ...(status && { status }),
        },
        notBlocked(user),
      ],
    }
    return findPage(clientDocuments, filter, pageOptions(request.query, SORTS), codecs.clientDocuments.fromDb)
  })

  app.post('/client-documents', { schema: { body: documentSchema } }, async (request) => {
    const user = currentUser(request)
    const { template, fields } = await documentFromBody(collections, user, request.body)
    const now = new Date()
    const document = codecs.clientDocuments.toDb(
      {
        ...fields,
        id: new ObjectId(),
        isArchived: false,
        ownerId: user._id,
        authorName: `${user.firstName} ${user.lastName}`,
        authorRole: user.organismRole,
        createdOn: now,
        modifiedOn: now,
      },
      template,
    ) as ClientDocumentDoc
    await clientDocuments.insertOne(document)
    await notifyDocument(collections, user, 'CLIENT_DOCUMENT_CREATED', document)
    return codecs.clientDocuments.fromDb(document)
  })

  // The user's drafts, with their client file (null without one), but those of a blocked client file.
  app.get('/client-documents/my-incomplete/list', async (request) => {
    const user = currentUser(request)
    const drafts = await clientDocuments
      .find({ $and: [{ ownerId: user._id, status: 'DRAFT', isArchived: false }, notBlocked(user)] })
      .toArray()
    // A draft without a client file gives a null id, which matches nothing.
    const clientIds = drafts.map(({ clientId }) => objectIdOf(clientId)) as ObjectId[]
    const clients = await collections.clientFiles.find({ _id: { $in: clientIds } }).toArray()
    const clientsById = new Map(clients.map((client) => [client._id.toHexString(), client]))
    return drafts.map((document) => {
      const id = objectIdOf(document.clientId)
      const client = id && clientsById.get(id.toHexString())
      return { ...codecs.clientDocuments.fromDb(document), client: client ? codecs.clientFiles.fromDb(client) : null }
    })
  })

  app.get('/client-documents/:id', { schema: { params: idParams } }, async (request) => {
    const user = currentUser(request)
    const document = await clientDocuments.findOne({ _id: request.params.id })
    if (!document) throw notFound()
    assertNotBlocked(user, document.clientId)
    if (!canRead(user, document)) throw forbidden()
    return codecs.clientDocuments.fromDb(document)
  })

  app.put('/client-documents/:id', { schema: { params: idParams, body: documentSchema } }, async (request) => {
    const user = currentUser(request)
    const { id } = request.params
    const stored = await clientDocuments.findOne({ _id: id })
    if (!stored) throw notFound()
    assertNotBlocked(user, stored.clientId)
    if (!canWrite(user, stored)) throw forbidden()
    // A document keeps its template (the mock and the old server took the body's): the rights above and the
    // validation below are the stored template's.
    if (String(stored.formId) !== request.body.formId.toHexString()) {
      throw badRequest(INVALID_DOCUMENT, { errors: { formId: 'frozen' } })
    }
    const { template, fields } = await documentFromBody(collections, user, request.body, stored.formId)
    // The body's fields only: the author, `createdOn`, `isArchived` and `formId` stay as stored (the old `replaceOne`
    // took them from the body), and so do the values of removed fields.
    const values = withStoredOrphans(template.fields, fields.values, stored.values)
    const changes = codecs.clientDocuments.toDb({ ...fields, values, modifiedOn: new Date() }, template)
    const document = await clientDocuments.findOneAndUpdate({ _id: id }, { $set: changes }, { returnDocument: 'after' })
    if (!document) throw notFound()
    await notifyDocument(collections, user, 'CLIENT_DOCUMENT_MODIFIED', document)
    return codecs.clientDocuments.fromDb(document)
  })

  // Archives, as the old server (backend.md [2]): every document must exist and be the user's to change, else the
  // batch is refused. Their notifications go first (backend.md [7]), then the documents.
  app.delete('/client-documents', async (request, reply) => {
    const user = currentUser(request)
    const ids = idsFromBody(request.body)
    const documents = await clientDocuments.find({ _id: { $in: ids } }).toArray()
    if (documents.length !== new Set(ids.map((id) => id.toHexString())).size) throw notFound()
    for (const document of documents) {
      assertNotBlocked(user, document.clientId)
      if (!canWrite(user, document)) throw forbidden()
    }
    await deleteNotificationsOf(collections, ids)
    await setArchived(clientDocuments, ids, true)
    return reply.status(204).send()
  })

  done()
}
