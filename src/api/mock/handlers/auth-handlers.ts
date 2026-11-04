import { HttpResponse } from 'msw'
import { resetDb } from '../db'
import { findOr404 } from '../effects'
import { asRecord, badRequest, MockError, mockApi, noContent, paginate, writeSession } from '../kit'
import type { MockDatabase, StoredAccount } from '../schema'

const INVALID_CREDENTIALS = 'Code utilisateur ou mot de passe invalide'
const ACCOUNT_DISABLED = 'Le compte a été désactivé'

/** The sign-in's body: the account without its password, with the ids of its blocked client files. */
const signedIn = (db: MockDatabase, { password: _password, ...account }: StoredAccount) => {
  const blockedFiles = db.blockedFiles.filter((b) => b.userId === account.id).map((b) => b.clientId)
  return HttpResponse.json({ success: true, user: { ...account, blockedFiles } })
}

export const authHandlers = [
  mockApi.post(
    '/authenticate',
    ({ db, body }) => {
      const { username, password } = asRecord(body)
      const account = db.accounts.find((a) => a.username === username)
      // Password checked first: the old server told a disabled account apart without it.
      if (!account || account.password !== password) {
        throw new MockError(401, INVALID_CREDENTIALS, { code: 'invalidCredentials' })
      }
      if (account.isArchived) throw new MockError(401, ACCOUNT_DISABLED, { code: 'accountDisabled' })

      writeSession({ userId: account.id })
      return signedIn(db, account)
    },
    { anonymous: true },
  ),

  mockApi.delete(
    '/authenticate',
    () => {
      writeSession({ userId: null })
      return HttpResponse.json({})
    },
    { anonymous: true },
  ),

  // The session's user, read again (rights, blocked files): same body as the sign-in.
  mockApi.get('/me', ({ db, user }) => signedIn(db, findOr404(db.accounts, user.id))),

  mockApi.post(
    '/my-account/change-password',
    ({ db, user, body }) => {
      const { oldPassword, newPassword, confirmPassword } = asRecord(body)
      if (typeof newPassword !== 'string' || !newPassword || newPassword !== confirmPassword) {
        throw badRequest('Given entity does not respect Schema', { confirmPassword: 'isEqualToField' })
      }
      const account = db.accounts.find((a) => a.id === user.id)!
      if (account.password !== oldPassword) {
        throw new MockError(400, 'Mot de passe invalide', { code: 'invalidPassword' })
      }
      account.password = newPassword
      return HttpResponse.json({})
    },
    { writes: true },
  ),

  mockApi.get('/list-options', ({ db, query }) => paginate(db.listOptions, query)),

  // Mock only: the dev menu's actions.
  mockApi.post(
    '/__mock/expire-session',
    () => {
      writeSession({ userId: null })
      return noContent()
    },
    { anonymous: true },
  ),
  mockApi.post(
    '/__mock/reset',
    async () => {
      await resetDb()
      return noContent()
    },
    { anonymous: true },
  ),
]
