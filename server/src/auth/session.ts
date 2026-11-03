import { permissionsFromRoles, type Permission } from '@keeptrack/shared/roles'
import type { CookieSerializeOptions } from '@fastify/cookie'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { jwtVerify, SignJWT } from 'jose'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import type { Config } from '../config'
import type { UserAccountDoc } from '../db/collections'
import { HttpError } from '../errors'

// The session: a JWT (HS256) in the httpOnly cookie `KT-Auth`. No database read per request: a token older than
// RECHECK_MINUTES has its account read again (archived or password changed since the sign-in: refused; otherwise
// reissued with the current rights and blocked files). The session ends SESSION_HOURS after the sign-in, whatever the
// reissues.

export const SESSION_COOKIE = 'KT-Auth'

/** A cookie holds ~4 KB: a bigger token is logged, it may soon be dropped by the browser. */
const TOKEN_WARNING_BYTES = 3.5 * 1024

const ALGORITHM = 'HS256'

const claimsSchema = z.object({
  /** The account's id. */
  sub: z.string().regex(/^[0-9a-f]{24}$/),
  username: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  organismRole: z.string().nullable(),
  roles: z.array(z.string()),
  /** Ids of the client files blocked for the user. */
  blockedFiles: z.array(z.string()),
  /** Sign-in time (ms), moved to the password change for the session that changed it. */
  authAt: z.number(),
  /** Issue time (s): the token's age. */
  iat: z.number(),
  /** End of the session (s), fixed at the sign-in. */
  exp: z.number(),
})

type Claims = z.output<typeof claimsSchema>

/** What a token says about an account: read again at every recheck. */
type AccountClaims = Omit<Claims, 'authAt' | 'iat' | 'exp'>

/** The signed-in user of a request (`request.user`), as of the token. */
export interface SessionUser {
  /** Hex string, as on the wire. */
  id: string
  _id: ObjectId
  username: string
  firstName: string
  lastName: string
  organismRole: string | null
  roles: readonly string[]
  /** Derived from `roles` (`@keeptrack/shared/roles`). */
  permissions: readonly Permission[]
  blockedClientIds: ReadonlySet<string>
}

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by the session hook; null on an anonymous route. */
    user: SessionUser | null
  }
  interface FastifyContextConfig {
    /** No session needed (sign-in, sign-out). */
    anonymous?: boolean
  }
}

// Production accounts are not validated on read: a missing or null name must not make the token unreadable (every
// request would answer 401 right after a successful sign-in).
const textOf = (value: unknown) => (typeof value === 'string' ? value : '')

const accountClaims = (account: UserAccountDoc, blockedFiles: readonly string[]): AccountClaims => ({
  sub: account._id.toHexString(),
  username: textOf(account.username),
  firstName: textOf(account.firstName),
  lastName: textOf(account.lastName),
  organismRole: typeof account.organismRole === 'string' ? account.organismRole : null,
  roles: Array.isArray(account.roles) ? account.roles.filter((role) => typeof role === 'string') : [],
  blockedFiles: [...blockedFiles],
})

const userOf = (claims: AccountClaims): SessionUser => ({
  id: claims.sub,
  _id: new ObjectId(claims.sub),
  username: claims.username,
  firstName: claims.firstName,
  lastName: claims.lastName,
  organismRole: claims.organismRole,
  roles: claims.roles,
  permissions: permissionsFromRoles(claims.roles),
  blockedClientIds: new Set(claims.blockedFiles),
})

/** A password changed after the session's sign-in ends it (the changing session moves its `authAt`). */
const isPasswordChangedSince = (account: UserAccountDoc, authAt: number) =>
  !!account.passwordChangedOn && account.passwordChangedOn.getTime() > authAt

export type Sessions = ReturnType<typeof createSessions>

/** The session tools of an app: cookie, token, the hook that requires a session. */
export const createSessions = (config: Config) => {
  const key = new TextEncoder().encode(config.jwtSecret)
  const recheckMs = config.recheckMinutes * 60_000
  const cookieOptions: CookieSerializeOptions = {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
    secure: config.httpsOnly,
  }

  const notAuthenticated = (reply: FastifyReply) => {
    reply.clearCookie(SESSION_COOKIE, cookieOptions)
    return new HttpError(401, 'Not authenticated')
  }

  const blockedFilesOf = async (request: FastifyRequest, userId: ObjectId) => {
    const blocked = await request.server.collections.blockedFiles
      .find({ userId }, { projection: { clientId: 1 } })
      .toArray()
    return blocked.map(({ clientId }) => clientId.toHexString())
  }

  /** Signs the token, sets the cookie and `request.user`. */
  const issue = async (
    request: FastifyRequest,
    reply: FastifyReply,
    claims: AccountClaims,
    { authAt, exp }: Pick<Claims, 'authAt' | 'exp'>,
  ) => {
    const token = await new SignJWT({ ...claims, authAt })
      .setProtectedHeader({ alg: ALGORITHM })
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(key)
    if (token.length > TOKEN_WARNING_BYTES) {
      request.log.warn({ bytes: token.length, userId: claims.sub }, 'session token larger than 3.5 KB')
    }
    reply.setCookie(SESSION_COOKIE, token, cookieOptions)
    request.user = userOf(claims)
  }

  /** The verified claims of the request's cookie; null when absent, forged, expired or malformed. */
  const readToken = async (request: FastifyRequest): Promise<Claims | null> => {
    const token = request.cookies[SESSION_COOKIE]
    if (!token) return null
    try {
      const { payload } = await jwtVerify(token, key, { algorithms: [ALGORITHM] })
      const claims = claimsSchema.safeParse(payload)
      return claims.success ? claims.data : null
    } catch {
      return null
    }
  }

  /**
   * Reads the account again and reissues the token (same sign-in, same end); a missing or archived account, or a
   * password changed since the sign-in, ends the session (401, cookie cleared).
   */
  const refresh = async (request: FastifyRequest, reply: FastifyReply, claims: Claims) => {
    const account = await request.server.collections.userAccounts.findOne({ _id: new ObjectId(claims.sub) })
    if (!account || account.isArchived || isPasswordChangedSince(account, claims.authAt)) {
      throw notAuthenticated(reply)
    }
    const blockedFiles = await blockedFilesOf(request, account._id)
    await issue(request, reply, accountClaims(account, blockedFiles), claims)
    return { account, blockedFiles }
  }

  /** The request's valid claims, or a 401 (cookie cleared). */
  const requireClaims = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = await readToken(request)
    if (!claims) throw notAuthenticated(reply)
    return claims
  }

  return {
    /**
     * `onRequest` hook of a scope whose routes need a session (all of `/api` but those with `config: { anonymous:
     * true }`): sets `request.user`, or answers 401. Reads the account only when the token is older than
     * RECHECK_MINUTES.
     */
    requireSession: async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.routeOptions.config.anonymous) return
      const claims = await requireClaims(request, reply)
      if (Date.now() - claims.iat * 1000 > recheckMs) await refresh(request, reply, claims)
      else request.user = userOf(claims)
    },

    /** Sign-in: a new session for `account`, ending SESSION_HOURS from now. */
    signIn: async (request: FastifyRequest, reply: FastifyReply, account: UserAccountDoc) => {
      const blockedFiles = await blockedFilesOf(request, account._id)
      const now = Date.now()
      const exp = Math.floor((now + config.sessionHours * 3_600_000) / 1000)
      await issue(request, reply, accountClaims(account, blockedFiles), { authAt: now, exp })
      return blockedFiles
    },

    /** The request's session checked against the account now (`GET /me`), reissued. */
    refresh: async (request: FastifyRequest, reply: FastifyReply) =>
      refresh(request, reply, await requireClaims(request, reply)),

    /**
     * After the user's own password change at `changedOn`: the session that changed it stays valid (its `authAt` moves
     * to the change), the others end at their next recheck.
     */
    keepAfterPasswordChange: async (
      request: FastifyRequest,
      reply: FastifyReply,
      account: UserAccountDoc,
      changedOn: Date,
    ) => {
      const claims = await requireClaims(request, reply)
      const blockedFiles = await blockedFilesOf(request, account._id)
      await issue(request, reply, accountClaims(account, blockedFiles), {
        authAt: changedOn.getTime(),
        exp: claims.exp,
      })
    },

    signOut: (reply: FastifyReply) => {
      reply.clearCookie(SESSION_COOKIE, cookieOptions)
    },
  }
}
