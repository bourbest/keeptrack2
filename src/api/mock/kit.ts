import { ValidationError } from '@keeptrack/shared/document-validation'
import { delay, http, HttpResponse, type DefaultBodyType, type HttpResponseResolver, type PathParams } from 'msw'
import { getDb, persistDb } from './db'
import type { MockDatabase, StoredAccount } from './schema'

// What the old Express middlewares do around each route: CSRF, then authentication, then the handler; errors as
// `{ message, errors }`. Rights follow the target rules of doc/plan/step-2.md (matrix), not the old gaps.

export const API = import.meta.env.VITE_API_URL

const SESSION_STORAGE_KEY = 'keeptrack.mock-session'

interface MockSession {
  /** The auth cookie: null once expired or signed out. */
  userId: string | null
  /** The CSRF secret cookie outlives the auth cookie, as on the old server: an expired session answers 401, not 403. */
  csrfToken: string | null
}

export const readSession = (): MockSession => {
  try {
    return (JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? 'null') as MockSession | null) ?? emptySession
  } catch {
    return emptySession
  }
}

const emptySession: MockSession = { userId: null, csrfToken: null }

export const writeSession = (session: MockSession) => localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))

/** A failed request: thrown by handlers, answered as the old server's error body. */
export class MockError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly errors?: Record<string, unknown>,
  ) {
    super(message)
  }
}

export const badRequest = (message: string, errors?: Record<string, unknown>) => new MockError(400, message, errors)
export const forbidden = () => new MockError(403, 'Access denied')
export const notFound = () => new MockError(404, 'entity not found')

export const noContent = () => new HttpResponse(null, { status: 204 })

export interface MockUser extends Pick<
  StoredAccount,
  'id' | 'username' | 'firstName' | 'lastName' | 'organismRole' | 'roles'
> {
  /** Read on every request (the old server froze them in the JWT). */
  blockedClientIds: Set<string>
}

export interface MockContext<Params extends PathParams> {
  request: Request
  params: Params
  query: URLSearchParams
  db: MockDatabase
  user: MockUser
  /** Parsed JSON body (`undefined` without one). */
  body: unknown
}

type Handler<Params extends PathParams> = (context: MockContext<Params>) => Response | Promise<Response>

interface RouteOptions {
  /** No session needed (sign-in, mock actions). */
  anonymous?: boolean
  /** The handler changes data: persist the database afterwards. */
  writes?: boolean
}

const userOf = (db: MockDatabase, userId: string | null): MockUser | null => {
  const account = db.accounts.find((a) => a.id === userId && !a.isArchived)
  if (!account) return null
  const { id, username, firstName, lastName, organismRole, roles } = account
  return {
    id,
    username,
    firstName,
    lastName,
    organismRole,
    roles,
    blockedClientIds: new Set(db.blockedFiles.filter((b) => b.userId === account.id).map((b) => b.clientId)),
  }
}

const readBody = async (request: Request): Promise<unknown> => {
  const text = await request.clone().text()
  if (!text || !request.headers.get('Content-Type')?.includes('json')) return undefined
  return JSON.parse(text) as unknown
}

const toResponse = (error: unknown) => {
  if (error instanceof MockError) {
    return HttpResponse.json({ message: error.message, errors: error.errors }, { status: error.status })
  }
  if (error instanceof ValidationError) {
    return HttpResponse.json({ message: error.message, errors: error.errors }, { status: 400 })
  }
  console.error('Mock server error', error)
  return HttpResponse.json({ message: 'Internal server error' }, { status: 500 })
}

const route =
  (method: 'get' | 'post' | 'put' | 'delete') =>
  <Params extends PathParams = PathParams>(path: string, handler: Handler<Params>, options: RouteOptions = {}) => {
    const resolver: HttpResponseResolver<Params, DefaultBodyType> = async ({ request, params }) => {
      await delay()
      try {
        const session = readSession()
        if (method !== 'get' && !options.anonymous && request.headers.get('x-csrf-token') !== session.csrfToken) {
          throw new MockError(403, 'Bad CSRF Token')
        }
        const db = getDb()
        const user = userOf(db, session.userId)
        if (!user && !options.anonymous) throw new MockError(401, 'Not authenticated')

        const response = await handler({
          request,
          params,
          query: new URL(request.url).searchParams,
          db,
          user: user!,
          body: await readBody(request),
        })
        if (options.writes) persistDb()
        return response
      } catch (error) {
        return toResponse(error)
      }
    }
    return http[method]<Params>(path.startsWith('/public/') ? path : API + path, resolver)
  }

export const mockApi = { get: route('get'), post: route('post'), put: route('put'), delete: route('delete') }

// Rights (see the matrix of doc/plan/step-2.md), by role name (`ROLES` of @keeptrack/shared/roles).

export const hasRole = (user: MockUser, role: string) => user.roles.includes(role)

export const requireRole = (user: MockUser, role: string) => {
  if (!hasRole(user, role)) throw forbidden()
}

/** A resource tied to a client file blocked for the user answers 403. */
export const requireNotBlocked = (user: MockUser, clientId: string | null | undefined) => {
  if (clientId && user.blockedClientIds.has(clientId)) throw new MockError(403, 'access forbidden')
}

// Request helpers.

/** The ids of a batch action, from the body; blocked client files are silently ignored, as before. */
export const idsFromBody = (body: unknown): string[] => {
  if (!Array.isArray(body) || body.length === 0) throw badRequest('no ids provided in the body')
  return body.map(String)
}

export const asRecord = (body: unknown): Record<string, unknown> => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Given entity does not respect Schema')
  return body as Record<string, unknown>
}

export const booleanParam = (query: URLSearchParams, name: string): boolean | undefined => {
  const value = query.get(name)
  if (value === null) return undefined
  if (value === 'true' || value === 'false') return value === 'true'
  throw badRequest('Invalid filters parameters')
}

/** `isArchived` filter of the old `parseFilters`: false unless asked. */
export const archivedFilter = (query: URLSearchParams) => booleanParam(query, 'isArchived') === true

/** Case and accent insensitive, as Mongo's `fr` collation at strength 2. */
export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

/** `page` / `limit` (≤ 1000) / `sortby` / `sortdirection`, then `{ totalCount, entities }`. */
export const paginate = <T>(items: T[], query: URLSearchParams, sortKeys: Record<string, (item: T) => string> = {}) => {
  const sortby = query.get('sortby')?.toLowerCase()
  const sortKey = sortby ? sortKeys[sortby] : undefined
  if (sortby && !sortKey) throw badRequest('Invalid pagination parameters')
  const direction = query.get('sortdirection') === 'desc' ? -1 : 1
  const sorted = sortKey
    ? [...items].sort((a, b) => direction * sortKey(a).localeCompare(sortKey(b), 'fr', { sensitivity: 'base' }))
    : items
  const limit = Math.min(Number(query.get('limit')) || 0, 1000)
  const page = Number(query.get('page')) || 1
  const entities = limit ? sorted.slice((page - 1) * limit, page * limit) : sorted
  return HttpResponse.json({ totalCount: items.length, entities })
}

/** A downloaded file, as the old server streamed its spreadsheets. */
export const fileResponse = (content: BlobPart, filename: string, type: string) =>
  new HttpResponse(new Blob([content], { type }), {
    headers: {
      'Content-Type': type,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  })

const cellText = (cell: unknown): string => {
  if (cell == null) return ''
  if (typeof cell === 'string') return cell
  return typeof cell === 'number' || typeof cell === 'boolean' ? String(cell) : JSON.stringify(cell)
}

export const toCsv = (rows: unknown[][]) =>
  // BOM: Excel reads the accents.
  '﻿' +
  rows
    .map((row) =>
      row
        .map((cell) => {
          const text = cellText(cell)
          return /[",\n;]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
        })
        .join(';'),
    )
    .join('\r\n')
