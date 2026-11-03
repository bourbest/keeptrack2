import { ROLES } from '@keeptrack/shared/roles'
import { HttpResponse } from 'msw'
import { fileContents, newId, nowIso } from '../db'
import { authorOf, findOr404, notifyFollowers } from '../effects'
import {
  archivedFilter,
  asRecord,
  badRequest,
  fileResponse,
  idsFromBody,
  mockApi,
  noContent,
  paginate,
  requireNotBlocked,
  requireRole,
} from '../kit'
import type { StoredFile } from '../schema'

type FileParams = Record<'id', string>

// The old server's storage path: `/public/uploaded-files/<last 3>/<3 before>/<id>.<ext>`.
const uriOf = (id: string, name: string) => {
  const extension = name.includes('.') ? `.${name.split('.').pop()}` : ''
  return `/public/uploaded-files/${id.slice(-3)}/${id.slice(-6, -3)}/${id}${extension}`
}

const metadataFromBody = (body: unknown) => {
  const { name, clientId, documentDate } = asRecord(body) as Partial<StoredFile>
  const date = new Date(String(documentDate))
  if (!name || !clientId || !documentDate || Number.isNaN(date.getTime())) {
    throw badRequest('Given entity does not respect Schema')
  }
  return { name, clientId, documentDate: date.toISOString() }
}

export const fileHandlers = [
  mockApi.get('/uploaded-files', ({ db, user, query }) => {
    requireRole(user, ROLES.readContent)
    const clientId = query.get('clientId')
    requireNotBlocked(user, clientId)
    const isArchived = archivedFilter(query)
    return paginate(
      db.files.filter(
        (file) =>
          file.isArchived === isArchived &&
          (!clientId || file.clientId === clientId) &&
          !user.blockedClientIds.has(file.clientId),
      ),
      query,
    )
  }),

  // Metadata first; the content follows on `/:id/content`.
  mockApi.post(
    '/uploaded-files',
    ({ db, user, body }) => {
      requireRole(user, ROLES.readContent)
      const metadata = metadataFromBody(body)
      requireNotBlocked(user, metadata.clientId)
      if (!db.clients.some((client) => client.id === metadata.clientId)) throw badRequest('Client does not exist')
      const id = newId()
      const now = nowIso()
      const file: StoredFile = {
        ...metadata,
        id,
        uri: uriOf(id, metadata.name),
        isArchived: false,
        ...authorOf(user),
        createdOn: now,
        modifiedOn: now,
      }
      db.files.push(file)
      notifyFollowers(db, user, 'CLIENT_FILE_CREATED', file.clientId, file.id)
      return HttpResponse.json(file)
    },
    { writes: true },
  ),

  mockApi.put<FileParams>('/uploaded-files/:id/content', async ({ db, user, params, request }) => {
    requireRole(user, ROLES.readContent)
    const file = db.files.find((candidate) => candidate.id === params.id)
    if (!file) throw badRequest('File does not exist')
    requireNotBlocked(user, file.clientId)
    const content = (await request.formData()).get('file')
    if (!(content instanceof File)) throw badRequest('No file in the request')
    fileContents.set(file.id, content)
    return HttpResponse.json({ success: true })
  }),

  // Rename or re-date: the rest of the metadata stays the server's.
  mockApi.put<FileParams>(
    '/uploaded-files/:id',
    ({ db, user, params, body }) => {
      requireRole(user, ROLES.readContent)
      const stored = findOr404(db.files, params.id)
      requireNotBlocked(user, stored.clientId)
      const { name, documentDate } = metadataFromBody({ ...asRecord(body), clientId: stored.clientId })
      const file: StoredFile = { ...stored, name, documentDate, modifiedOn: nowIso() }
      db.files[db.files.indexOf(stored)] = file
      return HttpResponse.json(file)
    },
    { writes: true },
  ),

  mockApi.delete(
    '/uploaded-files',
    ({ db, user, body }) => {
      requireRole(user, ROLES.readContent)
      const ids = idsFromBody(body)
      for (const file of db.files) if (ids.includes(file.id)) requireNotBlocked(user, file.clientId)
      for (const id of ids) fileContents.delete(id)
      db.files = db.files.filter((file) => !ids.includes(file.id))
      return noContent()
    },
    { writes: true },
  ),

  // Authenticated and checked, unlike the old static route.
  mockApi.get('/public/uploaded-files/*', ({ db, user, request }) => {
    requireRole(user, ROLES.readContent)
    const uri = new URL(request.url).pathname
    const file = db.files.find((candidate) => candidate.uri === uri)
    if (!file) throw badRequest('File does not exist')
    requireNotBlocked(user, file.clientId)
    const content = fileContents.get(file.id)
    return content
      ? fileResponse(content, file.name, content.type || 'application/octet-stream')
      : fileResponse(`Fichier fictif du mock : ${file.name}\n`, `${file.name}.txt`, 'text/plain')
  }),
]
