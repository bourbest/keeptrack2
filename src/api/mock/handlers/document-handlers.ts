import { validateValues } from '@keeptrack/shared/document-validation'
import { ROLES } from '@keeptrack/shared/roles'
import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { HttpResponse } from 'msw'
import { newId, nowIso } from '../db'
import { authorOf, findOr404, notifyFollowers } from '../effects'
import {
  archivedFilter,
  asRecord,
  badRequest,
  forbidden,
  hasRole,
  idsFromBody,
  mockApi,
  noContent,
  notFound,
  paginate,
  requireNotBlocked,
  type MockUser,
} from '../kit'
import type { MockDatabase, StoredDocument } from '../schema'

type DocumentParams = Record<'id', string>

/** Without `canInteractWithClient`, a user only sees the documents they wrote. */
const canRead = (user: MockUser, document: StoredDocument) =>
  hasRole(user, ROLES.readContent) || document.ownerId === user.id

/** A completed evolution note: its author only. Any other document: its author, or whoever manages client files. */
const canWrite = (user: MockUser, document: StoredDocument) => {
  if (document.formId === EVOLUTIVE_NOTE_FORM_ID && document.status === 'COMPLETE') return document.ownerId === user.id
  return document.ownerId === user.id || hasRole(user, ROLES.access)
}

const documentFromBody = (db: MockDatabase, user: MockUser, body: unknown) => {
  const document = asRecord(body) as Partial<StoredDocument>
  const template = db.formTemplates.find((t) => t.id === document.formId)
  if (!template) throw badRequest('Form does not exist')
  if (!['DRAFT', 'COMPLETE'].includes(String(document.status))) {
    throw badRequest('Document does not respect Form Schema', { status: 'oneOf' })
  }
  const documentDate = new Date(String(document.documentDate))
  if (!document.documentDate || Number.isNaN(documentDate.getTime())) {
    throw badRequest('Document does not respect Form Schema', { documentDate: 'required' })
  }
  if (template.clientLink === 'MANDATORY') {
    if (!document.clientId) throw badRequest('Document does not respect Form Schema', { clientId: 'required' })
    if (!db.clients.some((client) => client.id === document.clientId)) throw badRequest('Client does not exist')
  }
  requireNotBlocked(user, document.clientId)
  return {
    ...document,
    clientId: document.clientId ?? null,
    documentDate: documentDate.toISOString(),
    values: validateValues(template, document.values ?? {}, 'values.'),
  }
}

export const documentHandlers = [
  mockApi.get('/client-documents', ({ db, user, query }) => {
    const clientId = query.get('clientId')
    requireNotBlocked(user, clientId)
    const isArchived = archivedFilter(query)
    const documents = db.documents.filter(
      (document) =>
        document.isArchived === isArchived &&
        (!clientId || document.clientId === clientId) &&
        !(document.clientId && user.blockedClientIds.has(document.clientId)) &&
        canRead(user, document),
    )
    return paginate(documents, query)
  }),

  mockApi.post(
    '/client-documents',
    ({ db, user, body }) => {
      const now = nowIso()
      const document = {
        ...documentFromBody(db, user, body),
        id: newId(),
        isArchived: false,
        ...authorOf(user),
        createdOn: now,
        modifiedOn: now,
      } as StoredDocument
      db.documents.push(document)
      notifyFollowers(db, user, 'CLIENT_DOCUMENT_CREATED', document.clientId, document.id, document.formId)
      return HttpResponse.json(document)
    },
    { writes: true },
  ),

  mockApi.get('/client-documents/my-incomplete/list', ({ db, user }) => {
    const drafts = db.documents.filter(
      (document) => document.ownerId === user.id && document.status === 'DRAFT' && !document.isArchived,
    )
    return HttpResponse.json(
      drafts.map((document) => ({
        ...document,
        client: db.clients.find((client) => client.id === document.clientId) ?? null,
      })),
    )
  }),

  mockApi.get<DocumentParams>('/client-documents/:id', ({ db, user, params }) => {
    const document = findOr404(db.documents, params.id)
    requireNotBlocked(user, document.clientId)
    if (!canRead(user, document)) throw forbidden()
    return HttpResponse.json(document)
  }),

  mockApi.put<DocumentParams>(
    '/client-documents/:id',
    ({ db, user, params, body }) => {
      const stored = findOr404(db.documents, params.id)
      requireNotBlocked(user, stored.clientId)
      if (!canWrite(user, stored)) throw forbidden()
      const document = {
        ...documentFromBody(db, user, body),
        id: stored.id,
        // Frozen: the body cannot change who wrote the document nor when.
        ownerId: stored.ownerId,
        authorName: stored.authorName,
        authorRole: stored.authorRole,
        createdOn: stored.createdOn,
        modifiedOn: nowIso(),
      } as StoredDocument
      db.documents[db.documents.indexOf(stored)] = document
      notifyFollowers(db, user, 'CLIENT_DOCUMENT_MODIFIED', document.clientId, document.id, document.formId)
      return HttpResponse.json(document)
    },
    { writes: true },
  ),

  // The old server archives on DELETE.
  mockApi.delete(
    '/client-documents',
    ({ db, user, body }) => {
      const documents = idsFromBody(body).map((id) => db.documents.find((document) => document.id === id))
      if (documents.some((document) => !document)) throw notFound()
      for (const document of documents as StoredDocument[]) {
        requireNotBlocked(user, document.clientId)
        if (!canWrite(user, document)) throw forbidden()
      }
      for (const document of documents as StoredDocument[]) document.isArchived = true
      return noContent()
    },
    { writes: true },
  ),
]
