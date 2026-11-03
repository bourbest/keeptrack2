import { getPath, validateValues } from '@keeptrack/shared/document-validation'
import { ROLES } from '@keeptrack/shared/roles'
import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { HttpResponse } from 'msw'
import { newId, nowIso } from '../db'
import { deleteClients, findOr404, notifyFollowers, purgeCandidates, withClientType } from '../effects'
import {
  archivedFilter,
  asRecord,
  badRequest,
  fileResponse,
  idsFromBody,
  mockApi,
  noContent,
  normalize,
  paginate,
  requireNotBlocked,
  requireRole,
  toCsv,
  type MockUser,
} from '../kit'
import type { MockDatabase, StoredClient } from '../schema'

type ClientParams = Record<'id', string>
type LinkParams = Record<'clientId', string>

const META_KEYS = ['id', 'isArchived', 'createdOn', 'modifiedOn', 'acceptPublipostageModifiedOn']

const fullName = (client: StoredClient) => `${client.firstName} ${client.lastName}`

/** Validated against the client template; the server-computed attributes are not stored. */
const clientFromBody = (db: MockDatabase, body: unknown): StoredClient => {
  const { clientType: _clientType, fullName: _fullName, ...client } = asRecord(body)
  const values = Object.fromEntries(Object.entries(client).filter(([key]) => !META_KEYS.includes(key)))
  return { ...client, ...validateValues(findOr404(db.formTemplates, CLIENT_FORM_ID), values) } as StoredClient
}

/** Batch ids without the user's blocked files (ignored, as before). */
const unblockedIds = (user: MockUser, body: unknown) => idsFromBody(body).filter((id) => !user.blockedClientIds.has(id))

const setArchived = (db: MockDatabase, ids: string[], isArchived: boolean) => {
  for (const client of db.clients) if (ids.includes(client.id)) client.isArchived = isArchived
}

const dayOf = (value: unknown) => (typeof value === 'string' ? value.slice(0, 10) : '')

const CLIENT_LIST_COLUMNS: [string, (client: StoredClient) => unknown][] = [
  ['Id participant', (client) => client.id],
  ['Prénom', (client) => client.firstName],
  ['Nom', (client) => client.lastName],
  ['Sexe', (client) => client.gender],
  ['Type de client', (client) => client.clientTypeId],
  ['Date de naissance', (client) => dayOf(client.birthDate)],
  ['Courriel', (client) => client.email],
  ['Accepte de recevoir des courriels', (client) => (client.acceptPublipostage ? 1 : '')],
  ['Accepte publi. modifié le', (client) => dayOf(client.acceptPublipostageModifiedOn)],
  ['Téléphone principal', (client) => getPath(client, 'mainPhoneNumber.value')],
  ['Ville', (client) => getPath(client, 'address.city')],
  ['Code postal', (client) => getPath(client, 'address.postalCode')],
]

export const clientHandlers = [
  mockApi.get('/client-files', ({ db, user, query }) => {
    const search = normalize(query.get('contains') ?? '')
    // A search is open to every account: quick entry picks the client of a document. The list is not.
    if (!search) requireRole(user, ROLES.access)
    const isArchived = archivedFilter(query)
    const clients = db.clients.filter(
      (client) =>
        client.isArchived === isArchived &&
        !user.blockedClientIds.has(client.id) &&
        normalize(fullName(client)).startsWith(search),
    )
    return paginate(
      clients.map((client) => withClientType(db, client)),
      query,
      { fullname: fullName },
    )
  }),

  mockApi.post(
    '/client-files',
    ({ db, user, body }) => {
      requireRole(user, ROLES.access)
      const now = nowIso()
      const client: StoredClient = {
        ...clientFromBody(db, body),
        id: newId(),
        isArchived: false,
        createdOn: now,
        modifiedOn: now,
      }
      client.acceptPublipostageModifiedOn = client.acceptPublipostage ? now : null
      db.clients.push(client)
      return HttpResponse.json(client)
    },
    { writes: true },
  ),

  mockApi.get<ClientParams>('/client-files/:id', ({ db, user, params }) => {
    requireRole(user, ROLES.access)
    requireNotBlocked(user, params.id)
    return HttpResponse.json(findOr404(db.clients, params.id))
  }),

  mockApi.put<ClientParams>(
    '/client-files/:id',
    ({ db, user, params, body }) => {
      requireRole(user, ROLES.access)
      requireNotBlocked(user, params.id)
      const stored = findOr404(db.clients, params.id)
      const client: StoredClient = {
        ...clientFromBody(db, body),
        id: stored.id,
        createdOn: stored.createdOn,
        modifiedOn: nowIso(),
      }
      if (client.acceptPublipostage !== stored.acceptPublipostage)
        client.acceptPublipostageModifiedOn = client.modifiedOn
      db.clients[db.clients.indexOf(stored)] = client
      return HttpResponse.json(client)
    },
    { writes: true },
  ),

  mockApi.post(
    '/client-files/archive',
    ({ db, user, body }) => {
      requireRole(user, ROLES.access)
      const ids = unblockedIds(user, body)
      setArchived(db, ids, true)
      db.subscriptions = db.subscriptions.filter((subscription) => !ids.includes(subscription.clientId))
      return noContent()
    },
    { writes: true },
  ),

  mockApi.post(
    '/client-files/restore',
    ({ db, user, body }) => {
      requireRole(user, ROLES.access)
      setArchived(db, unblockedIds(user, body), false)
      return noContent()
    },
    { writes: true },
  ),

  mockApi.delete(
    '/client-files',
    ({ db, user, body }) => {
      requireRole(user, ROLES.access)
      deleteClients(db, unblockedIds(user, body))
      return noContent()
    },
    { writes: true },
  ),

  mockApi.get('/purge-client-files', ({ db, user }) => {
    requireRole(user, ROLES.access)
    return HttpResponse.json(purgeCandidates(db))
  }),

  mockApi.post(
    '/purge-client-files',
    ({ db, user }) => {
      requireRole(user, ROLES.access)
      const purged = purgeCandidates(db)
      deleteClients(
        db,
        purged.map((client) => client.id),
      )
      return HttpResponse.json(purged)
    },
    { writes: true },
  ),

  mockApi.get('/my-clients', ({ db, user }) => {
    const followed = new Set(db.subscriptions.filter((s) => s.userId === user.id).map((s) => s.clientId))
    const clients = db.clients.filter((client) => followed.has(client.id) && !user.blockedClientIds.has(client.id))
    return HttpResponse.json(clients.map((client) => withClientType(db, client)))
  }),

  mockApi.get('/reports/client-list', ({ db, user }) => {
    requireRole(user, ROLES.readContent)
    const clients = db.clients.filter((client) => !client.isArchived && !user.blockedClientIds.has(client.id))
    const rows = [
      CLIENT_LIST_COLUMNS.map(([header]) => header),
      ...clients.map((client) => CLIENT_LIST_COLUMNS.map(([, value]) => value(client))),
    ]
    return fileResponse(toCsv(rows), 'participants.csv', 'text/csv')
  }),

  // Links between client files, seen from `clientId`, the other end joined as `client`.
  mockApi.get<LinkParams>('/client-files/:clientId/client-links', ({ db, user, params }) => {
    requireRole(user, ROLES.access)
    requireNotBlocked(user, params.clientId)
    const links = db.links.filter((link) => link.clientId1 === params.clientId || link.clientId2 === params.clientId)
    return HttpResponse.json(
      links.map((link) => {
        const otherId = link.clientId1 === params.clientId ? link.clientId2 : link.clientId1
        const other = db.clients.find((client) => client.id === otherId)
        return { ...link, client: other ? withClientType(db, other) : null }
      }),
    )
  }),

  mockApi.post<LinkParams>(
    '/client-files/:clientId/client-links',
    ({ db, user, params, body }) => {
      requireRole(user, ROLES.access)
      const { clientId1, clientId2 } = asRecord(body) as { clientId1?: string; clientId2?: string }
      if (!clientId1 || !clientId2) throw badRequest('Given entity does not respect Schema')
      if (clientId1 === clientId2) throw badRequest('Cannot link client file to self')
      for (const clientId of [clientId1, clientId2]) requireNotBlocked(user, clientId)
      if (![clientId1, clientId2].includes(params.clientId)) throw badRequest('The link does not involve this client')
      if (db.clients.filter((client) => client.id === clientId1 || client.id === clientId2).length !== 2) {
        throw badRequest('At least one end of the link does not exist')
      }
      const ends = new Set([clientId1, clientId2])
      if (db.links.some((link) => ends.has(link.clientId1) && ends.has(link.clientId2))) {
        throw badRequest('This link already exists')
      }
      const now = nowIso()
      const link = { id: newId(), clientId1, clientId2, createdOn: now, modifiedOn: now }
      db.links.push(link)
      notifyFollowers(db, user, 'CLIENT_LINK_CREATED', clientId1, link.id)
      notifyFollowers(db, user, 'CLIENT_LINK_CREATED', clientId2, link.id)
      return HttpResponse.json(link)
    },
    { writes: true },
  ),

  mockApi.delete<LinkParams>(
    '/client-files/:clientId/client-links',
    ({ db, user, params, body }) => {
      requireRole(user, ROLES.access)
      requireNotBlocked(user, params.clientId)
      const ids = idsFromBody(body)
      // Only this client's links (the old server ignored `clientId`).
      db.links = db.links.filter(
        (link) => !ids.includes(link.id) || (link.clientId1 !== params.clientId && link.clientId2 !== params.clientId),
      )
      return noContent()
    },
    { writes: true },
  ),
]
