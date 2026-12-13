import { permissionsFromRoles } from '@keeptrack/shared/roles'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { currentUser, requirePermission } from '../auth/guards'
import { isLongEnough, passwordFields } from '../auth/passwords'
import type { Sessions } from '../auth/session'
import { codecs } from '../db/codecs'
import { badRequest, isDuplicateKey, notFound } from '../errors'
import { archivedFilter, findPage, idsFromBody, pageOptions, setArchived, startsWith, zBooleanParam } from '../lists'
import { idParams, requiredText } from '../schemas'

const SORTS = { fullname: 'fullName' }

const listQuerySchema = z.looseObject({ contains: z.string().optional(), isArchived: zBooleanParam })

// Only these fields are written; the rest of the body (id, dates, isArchived, a legacy email…) is ignored.
const accountSchema = z.object({
  username: requiredText,
  firstName: requiredText,
  lastName: requiredText,
  organismRole: requiredText,
  roles: z.array(z.string()),
  password: z.string().nullish(),
  confirmPassword: z.string().nullish(),
})

const newAccountSchema = accountSchema.extend({ password: z.string().min(1) })

type AccountBody = z.output<typeof accountSchema>

const invalidAccount = (errors: Record<string, string>, code?: string) =>
  badRequest('Given entity does not respect Schema', { errors, ...(code && { code }) })

/** The password to set, if any: confirmed by `confirmPassword`, as the old schema, and long enough (added). */
const newPasswordOf = ({ password, confirmPassword }: AccountBody) => {
  if (!password) return undefined
  if (password !== confirmPassword) throw invalidAccount({ confirmPassword: 'isEqualToField' })
  if (!isLongEnough(password)) throw invalidAccount({ password: 'minLength' })
  return password
}

// The mock's body (`errors.username`, the frontend shows it on the field), plus the code of a unique index.
const usernameTaken = () => invalidAccount({ username: 'unique' }, 'duplicateKey')

/** Accounts, all under `accounts.manage`. The old `updateAccount` changes names, organism role and roles only. */
export const accountRoutes = (sessions: Sessions) => (scope: FastifyInstance, _options: unknown, done: () => void) => {
  const app = scope.withTypeProvider<ZodTypeProvider>()
  const accounts = app.collections.userAccounts
  app.addHook('preValidation', requirePermission('accounts.manage'))

  app.get('/accounts', { schema: { querystring: listQuerySchema } }, async (request) => {
    const { contains, isArchived } = request.query
    const filter = { ...archivedFilter({ isArchived }), ...startsWith('fullName', contains) }
    return findPage(accounts, filter, pageOptions(request.query, SORTS), codecs.userAccounts.fromDb)
  })

  app.post('/accounts', { schema: { body: newAccountSchema } }, async (request) => {
    const body = request.body
    const password = newPasswordOf(body)!
    if (await accounts.findOne({ username: body.username })) throw usernameTaken()
    const now = new Date()
    const account = {
      ...codecs.userAccounts.toDb({
        id: new ObjectId(),
        username: body.username,
        firstName: body.firstName,
        lastName: body.lastName,
        organismRole: body.organismRole,
        roles: body.roles,
        isArchived: false,
        createdOn: now,
        modifiedOn: now,
      }),
      ...(await passwordFields(password)),
    }
    try {
      await accounts.insertOne(account)
    } catch (error) {
      // Created by someone else since the check.
      if (isDuplicateKey(error)) throw usernameTaken()
      throw error
    }
    return codecs.userAccounts.fromDb(account)
  })

  app.post('/accounts/archive', async (request, reply) => {
    const ids = idsFromBody(request.body)
    // A manager cannot lock themselves out (backend.md [10]).
    if (ids.some((id) => id.equals(currentUser(request)._id))) {
      throw badRequest('You cannot archive your own account')
    }
    await setArchived(accounts, ids, true)
    return reply.status(204).send()
  })

  app.post('/accounts/restore', async (request, reply) => {
    await setArchived(accounts, idsFromBody(request.body), false)
    return reply.status(204).send()
  })

  app.get('/accounts/:id', { schema: { params: idParams } }, async (request) => {
    const account = await accounts.findOne({ _id: request.params.id })
    if (!account) throw notFound()
    return codecs.userAccounts.fromDb(account)
  })

  app.put('/accounts/:id', { schema: { params: idParams, body: accountSchema } }, async (request, reply) => {
    const { id } = request.params
    const body = request.body
    const password = newPasswordOf(body)
    const user = currentUser(request)
    const isSelf = id.equals(user._id)
    if (isSelf && !permissionsFromRoles(body.roles).includes('accounts.manage')) {
      throw badRequest('You cannot remove your own right to manage accounts')
    }
    const changed = password ? await passwordFields(password) : undefined
    // The username is ignored, as before (the frontend freezes it).
    const changes = {
      ...codecs.userAccounts.toDb({
        firstName: body.firstName,
        lastName: body.lastName,
        organismRole: body.organismRole,
        roles: body.roles,
        modifiedOn: new Date(),
      }),
      ...changed,
    }
    const account = await accounts.findOneAndUpdate({ _id: id }, { $set: changes }, { returnDocument: 'after' })
    if (!account) throw notFound()
    // Like the user's own change: the session that changed its password stays, the others end.
    if (isSelf && changed) await sessions.keepAfterPasswordChange(request, reply, account, changed.passwordChangedOn)
    return codecs.userAccounts.fromDb(account)
  })

  done()
}
