import { compare, hash, hashSync } from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { codecs } from '../db/codecs'
import type { UserAccountDoc } from '../db/collections'
import { badRequest, HttpError } from '../errors'
import { currentUser } from './guards'
import { BCRYPT_COST, isLongEnough, needsRehash, passwordFields } from './passwords'
import type { Sessions } from './session'

/** Compared when the username is unknown, so the answer takes as long as a wrong password. */
const UNKNOWN_USER_HASH = hashSync(randomUUID(), BCRYPT_COST)

interface AuthOptions {
  /** Sign-in attempts per minute and per IP (`SIGN_IN_RATE_LIMIT`), successful ones included; 0: no limit. */
  signInRateLimit: number
}

// Same messages as the old server and the mock; `code` added for the frontend.
const invalidCredentials = () =>
  new HttpError(401, 'Code utilisateur ou mot de passe invalide', { code: 'invalidCredentials' })
const accountDisabled = () => new HttpError(401, 'Le compte a été désactivé', { code: 'accountDisabled' })

/** The signed-in user as the old server answered it: the account without its hash, with the blocked files' ids. */
const signedInUser = (account: UserAccountDoc, blockedFiles: string[]) => ({
  ...codecs.userAccounts.fromDb(account),
  blockedFiles,
})

const credentialsSchema = z.object({ username: z.string(), password: z.string() })

const changePasswordSchema = z.object({ oldPassword: z.string(), newPassword: z.string(), confirmPassword: z.string() })

/** Sign-in, sign-out, the session's user, the user's own password. */
export const authRoutes =
  (sessions: Sessions, { signInRateLimit }: AuthOptions) =>
  (scope: FastifyInstance, _options: unknown, done: () => void) => {
    const app = scope.withTypeProvider<ZodTypeProvider>()
    const rateLimit = signInRateLimit > 0 ? { max: signInRateLimit, timeWindow: '1 minute' } : false

    app.post(
      '/authenticate',
      { schema: { body: credentialsSchema }, config: { anonymous: true, rateLimit } },
      async (request, reply) => {
        const { username, password } = request.body
        const account = await app.collections.userAccounts.findOne({ username })
        // Password first: the old server told a disabled account apart without it.
        const isValid = await compare(password, account?.passwordHash ?? UNKNOWN_USER_HASH)
        if (!account || !isValid) throw invalidCredentials()
        if (account.isArchived) throw accountDisabled()
        // Same password, stronger hash: no `passwordChangedOn` (the other sessions stay); a concurrent change wins.
        if (needsRehash(account.passwordHash)) {
          await app.collections.userAccounts.updateOne(
            { _id: account._id, passwordHash: account.passwordHash },
            { $set: { passwordHash: await hash(password, BCRYPT_COST) } },
          )
        }

        const blockedFiles = await sessions.signIn(request, reply, account)
        return { success: true, user: signedInUser(account, blockedFiles) }
      },
    )

    app.delete('/authenticate', { config: { anonymous: true } }, (_request, reply) => {
      sessions.signOut(reply)
      return {}
    })

    // Added: the session checked against the account now, reissued; same body as the sign-in.
    app.get('/me', async (request, reply) => {
      const { account, blockedFiles } = await sessions.refresh(request, reply)
      return { success: true, user: signedInUser(account, blockedFiles) }
    })

    app.post('/my-account/change-password', { schema: { body: changePasswordSchema } }, async (request, reply) => {
      const { oldPassword, newPassword, confirmPassword } = request.body
      if (!newPassword || newPassword !== confirmPassword) {
        throw badRequest('Given entity does not respect Schema', { errors: { confirmPassword: 'isEqualToField' } })
      }
      if (!isLongEnough(newPassword)) {
        throw badRequest('Given entity does not respect Schema', { errors: { newPassword: 'minLength' } })
      }
      const accounts = app.collections.userAccounts
      const account = await accounts.findOne({ _id: currentUser(request)._id })
      if (!account) {
        sessions.signOut(reply)
        throw new HttpError(401, 'Not authenticated')
      }
      if (!(await compare(oldPassword, account.passwordHash))) {
        throw badRequest('Mot de passe invalide', { code: 'invalidPassword' })
      }

      const changed = await passwordFields(newPassword)
      await accounts.updateOne({ _id: account._id }, { $set: changed })
      await sessions.keepAfterPasswordChange(request, reply, account, changed.passwordChangedOn)
      return {}
    })

    done()
  }
