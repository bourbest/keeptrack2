import type { Permission } from '@keeptrack/shared/roles'
import type { FastifyReply, FastifyRequest, HookHandlerDoneFunction } from 'fastify'
import { ObjectId } from 'mongodb'
import { forbidden, HttpError } from '../errors'
import type { SessionUser } from './session'

// Rights of the matrix of doc/plan/step-2.md ("Matrice des droits appliquée par le mock"): permissions derived from the
// token's roles, and the client files blocked for the user. See doc/conventions/server.md.

/** The signed-in user of a route that needs a session (all of `/api` but the anonymous ones). */
export const currentUser = (request: FastifyRequest): SessionUser => {
  if (!request.user) throw new Error('currentUser: no session on this route (anonymous route?)')
  return request.user
}

export const hasPermission = (user: SessionUser, permission: Permission) => user.permissions.includes(permission)

/** 403 without `permission`. */
export const assertPermission = (user: SessionUser, permission: Permission) => {
  if (!hasPermission(user, permission)) throw forbidden()
}

const READ_METHODS = new Set(['GET', 'HEAD'])

/** What a route or a module needs: one permission for every method, or one for reads and / or one for writes. */
export type PermissionRule = Permission | { read?: Permission; write?: Permission }

/**
 * `preValidation` hook answering 403 without the permission, before the request is validated (a refused request never
 * learns what its body lacks): on a route (`{ preValidation: requirePermission('…') }`) or on a module's scope
 * (`scope.addHook('preValidation', requirePermission({ write: 'formTemplates.manage' }))`). A read is a GET or a HEAD;
 * any other method is a write.
 */
export const requirePermission =
  (rule: PermissionRule) => (request: FastifyRequest, _reply: FastifyReply, done: HookHandlerDoneFunction) => {
    const permission = typeof rule === 'string' ? rule : READ_METHODS.has(request.method) ? rule.read : rule.write
    try {
      if (permission) assertPermission(currentUser(request), permission)
      done()
    } catch (error) {
      done(error as Error)
    }
  }

// Blocked client files: absent from lists, 403 on any resource tied to one, ids left out of batches (as before).

type ClientId = string | ObjectId | null | undefined

/** Lowercase hex, as `toHexString()` and the token: `5BF8…` names the same client file as `5bf8…`. */
const hexOf = (clientId: ClientId) => (clientId instanceof ObjectId ? clientId.toHexString() : clientId?.toLowerCase())

export const isBlocked = (user: SessionUser, clientId: ClientId) => {
  const hex = hexOf(clientId)
  return !!hex && user.blockedClientIds.has(hex)
}

/** 403 on a resource tied to a client file blocked for the user (same message as the mock). */
export const assertNotBlocked = (user: SessionUser, clientId: ClientId) => {
  if (isBlocked(user, clientId)) throw new HttpError(403, 'access forbidden')
}

/** A batch's ids without the blocked client files: silently ignored, as the old server. */
export const withoutBlocked = <Id extends string | ObjectId>(user: SessionUser, clientIds: readonly Id[]) =>
  clientIds.filter((clientId) => !isBlocked(user, clientId))

/**
 * Mongo filter leaving out the documents tied to a blocked client file, through `field` (`clientId`, `_id` for
 * `ClientFile`…), to combine with the list's filter (`{ ...filter, ...notBlocked(user) }`). Both stored forms are
 * matched: `ClientDocument.clientId` may be a hex string (see `codecs.clientDocuments`).
 */
export const notBlocked = (user: SessionUser, field = 'clientId'): Record<string, unknown> => {
  if (user.blockedClientIds.size === 0) return {}
  const hex = [...user.blockedClientIds]
  return { [field]: { $nin: [...hex.map((id) => new ObjectId(id)), ...hex] } }
}
