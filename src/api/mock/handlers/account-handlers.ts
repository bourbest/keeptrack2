import { ROLES } from '@keeptrack/shared/roles'
import { HttpResponse } from 'msw'
import { newId, nowIso } from '../db'
import { findOr404, withClientType } from '../effects'
import {
  archivedFilter,
  asRecord,
  badRequest,
  booleanParam,
  idsFromBody,
  mockApi,
  noContent,
  normalize,
  paginate,
  requireNotBlocked,
  requireRole,
} from '../kit'
import type { MockDatabase, StoredAccount } from '../schema'

type AccountParams = Record<'id', string>
type BlockedParams = Record<'userId', string>

const withoutPassword = ({ password: _password, ...account }: StoredAccount) => account

const fullName = (account: Pick<StoredAccount, 'firstName' | 'lastName'>) => `${account.firstName} ${account.lastName}`

const accountFieldsFromBody = (body: unknown, isNew: boolean) => {
  const account = asRecord(body)
  const { username, firstName, lastName, organismRole, roles, password, confirmPassword } = account
  const errors: Record<string, string> = {}
  for (const [key, value] of Object.entries({ username, firstName, lastName, organismRole })) {
    if (typeof value !== 'string' || !value.trim()) errors[key] = 'required'
  }
  if (!Array.isArray(roles)) errors.roles = 'isOfTypeArray'
  if (isNew && !password) errors.password = 'required'
  if (password && password !== confirmPassword) errors.confirmPassword = 'isEqualToField'
  if (Object.keys(errors).length) throw badRequest('Given entity does not respect Schema', errors)
  return { account, password: typeof password === 'string' && password ? password : undefined }
}

const setArchived = (db: MockDatabase, ids: string[], isArchived: boolean) => {
  for (const account of db.accounts) if (ids.includes(account.id)) account.isArchived = isArchived
}

export const accountHandlers = [
  mockApi.get('/accounts', ({ db, user, query }) => {
    requireRole(user, ROLES.accounts)
    const isArchived = archivedFilter(query)
    const search = normalize(query.get('contains') ?? '')
    const accounts = db.accounts.filter(
      (account) => account.isArchived === isArchived && normalize(fullName(account)).startsWith(search),
    )
    // `sortby` is matched lowercased: the front sends `fullname`, the old server sorts on `fullName`.
    return paginate(accounts.map(withoutPassword), query, {
      fullname: fullName,
    })
  }),

  mockApi.post(
    '/accounts',
    ({ db, user, body }) => {
      requireRole(user, ROLES.accounts)
      const { account, password } = accountFieldsFromBody(body, true)
      if (db.accounts.some((a) => a.username === account.username)) {
        throw badRequest('Given entity does not respect Schema', { username: 'unique' })
      }
      const { confirmPassword: _confirm, password: _password, ...fields } = account
      const now = nowIso()
      const created = {
        ...fields,
        id: newId(),
        password: password!,
        isArchived: false,
        createdOn: now,
        modifiedOn: now,
      } as StoredAccount
      db.accounts.push(created)
      return HttpResponse.json(withoutPassword(created))
    },
    { writes: true },
  ),

  mockApi.post(
    '/accounts/archive',
    ({ db, user, body }) => {
      requireRole(user, ROLES.accounts)
      const ids = idsFromBody(body)
      // Target rule (backend.md [10]): a manager cannot lock themselves out.
      if (ids.includes(user.id)) throw badRequest('You cannot archive your own account')
      setArchived(db, ids, true)
      return noContent()
    },
    { writes: true },
  ),

  mockApi.post(
    '/accounts/restore',
    ({ db, user, body }) => {
      requireRole(user, ROLES.accounts)
      setArchived(db, idsFromBody(body), false)
      return noContent()
    },
    { writes: true },
  ),

  mockApi.get<AccountParams>('/accounts/:id', ({ db, user, params }) => {
    requireRole(user, ROLES.accounts)
    return HttpResponse.json(withoutPassword(findOr404(db.accounts, params.id)))
  }),

  // Like the old `updateAccount`: only these fields change, the rest of the stored account stays.
  mockApi.put<AccountParams>(
    '/accounts/:id',
    ({ db, user, params, body }) => {
      requireRole(user, ROLES.accounts)
      const stored = findOr404(db.accounts, params.id)
      const { account, password } = accountFieldsFromBody(body, false)
      if (stored.id === user.id && !(account.roles as string[]).includes(ROLES.accounts)) {
        throw badRequest('You cannot remove your own right to manage accounts')
      }
      Object.assign(stored, {
        firstName: account.firstName,
        lastName: account.lastName,
        roles: account.roles,
        organismRole: account.organismRole,
        modifiedOn: nowIso(),
        ...(password && { password }),
      })
      return HttpResponse.json(withoutPassword(stored))
    },
    { writes: true },
  ),

  mockApi.get<BlockedParams>('/accounts/:userId/blocked-files', ({ db, user, params }) => {
    requireRole(user, ROLES.accounts)
    return HttpResponse.json(
      db.blockedFiles
        .filter((blocked) => blocked.userId === params.userId)
        .map((blocked) => {
          const client = db.clients.find((c) => c.id === blocked.clientId)
          return { ...blocked, client: client ? withClientType(db, client) : null }
        }),
    )
  }),

  mockApi.post<BlockedParams>(
    '/accounts/:userId/blocked-files',
    ({ db, user, params, body }) => {
      requireRole(user, ROLES.accounts)
      const { clientId } = asRecord(body)
      if (typeof clientId !== 'string') throw badRequest('Given entity does not respect Schema')
      findOr404(db.accounts, params.userId)
      if (db.blockedFiles.some((b) => b.userId === params.userId && b.clientId === clientId)) {
        throw badRequest('This client file is already blocked')
      }
      if (!db.clients.some((client) => client.id === clientId)) throw badRequest('client does not exist')
      const now = nowIso()
      const blocked = { id: newId(), userId: params.userId, clientId, createdOn: now, modifiedOn: now }
      db.blockedFiles.push(blocked)
      return HttpResponse.json(blocked)
    },
    { writes: true },
  ),

  mockApi.delete<BlockedParams>(
    '/accounts/:userId/blocked-files',
    ({ db, user, params, body }) => {
      requireRole(user, ROLES.accounts)
      const ids = idsFromBody(body)
      db.blockedFiles = db.blockedFiles.filter((b) => !ids.includes(b.id) || b.userId !== params.userId)
      return noContent()
    },
    { writes: true },
  ),

  // The signed-in user's own subscriptions and notifications only.
  mockApi.get('/client-feed-subscriptions', ({ db, user, query }) => {
    requireRole(user, ROLES.readContent)
    const clientId = query.get('clientId')
    const isArchived = archivedFilter(query)
    return paginate(
      db.subscriptions.filter(
        (s) => s.userId === user.id && s.isArchived === isArchived && (!clientId || s.clientId === clientId),
      ),
      query,
    )
  }),

  mockApi.post(
    '/client-feed-subscriptions',
    ({ db, user, body }) => {
      requireRole(user, ROLES.readContent)
      const { clientId, fromDate } = asRecord(body)
      if (typeof clientId !== 'string' || typeof fromDate !== 'string') {
        throw badRequest('Given entity does not respect Schema')
      }
      requireNotBlocked(user, clientId)
      if (!db.clients.some((client) => client.id === clientId)) throw badRequest('Client does not exist')
      if (db.subscriptions.some((s) => s.userId === user.id && s.clientId === clientId)) {
        throw badRequest('Already subscribed')
      }
      const now = nowIso()
      const subscription = {
        id: newId(),
        clientId,
        userId: user.id,
        fromDate: new Date(fromDate).toISOString(),
        isArchived: false,
        createdOn: now,
        modifiedOn: now,
      }
      db.subscriptions.push(subscription)
      return HttpResponse.json(subscription)
    },
    { writes: true },
  ),

  mockApi.delete(
    '/client-feed-subscriptions',
    ({ db, user, body }) => {
      requireRole(user, ROLES.readContent)
      const ids = idsFromBody(body)
      db.subscriptions = db.subscriptions.filter((s) => !ids.includes(s.id) || s.userId !== user.id)
      return noContent()
    },
    { writes: true },
  ),

  mockApi.get('/notifications', ({ db, user, query }) => {
    const isRead = booleanParam(query, 'isRead')
    const fromDate = query.get('fromDate')
    return paginate(
      db.notifications.filter(
        (n) =>
          n.userId === user.id &&
          !n.isArchived &&
          (isRead === undefined || n.isRead === isRead) &&
          (!fromDate || n.createdOn > new Date(fromDate).toISOString()) &&
          !user.blockedClientIds.has(n.clientId),
      ),
      query,
    )
  }),

  // Read = deleted, as on the old server.
  mockApi.delete(
    '/notifications',
    ({ db, user, body }) => {
      const ids = idsFromBody(body)
      db.notifications = db.notifications.filter((n) => !ids.includes(n.id) || n.userId !== user.id)
      return noContent()
    },
    { writes: true },
  ),
]
