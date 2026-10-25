import { HttpResponse } from 'msw'
import { resetDb } from '../db'
import { asRecord, badRequest, MockError, mockApi, noContent, paginate, readSession, writeSession } from '../kit'

const INVALID_CREDENTIALS = 'Code utilisateur ou mot de passe invalide'
const ACCOUNT_DISABLED = 'Le compte a été désactivé'

export const authHandlers = [
  mockApi.post(
    '/authenticate',
    ({ db, body }) => {
      const { username, password } = asRecord(body)
      const account = db.accounts.find((a) => a.username === username)
      // Password checked first: the old server told a disabled account apart without it.
      if (!account || account.password !== password) throw new MockError(401, INVALID_CREDENTIALS)
      if (account.isArchived) throw new MockError(401, ACCOUNT_DISABLED)

      const csrfToken = crypto.randomUUID()
      writeSession({ userId: account.id, csrfToken })
      const { password: _password, ...user } = account
      const blockedFiles = db.blockedFiles.filter((b) => b.userId === account.id).map((b) => b.clientId)
      return HttpResponse.json({ success: true, user: { ...user, blockedFiles }, csrfToken })
    },
    { anonymous: true },
  ),

  mockApi.delete(
    '/authenticate',
    () => {
      writeSession({ ...readSession(), userId: null })
      return HttpResponse.json({})
    },
    { anonymous: true },
  ),

  mockApi.post(
    '/my-account/change-password',
    ({ db, user, body }) => {
      const { oldPassword, newPassword, confirmPassword } = asRecord(body)
      if (typeof newPassword !== 'string' || !newPassword || newPassword !== confirmPassword) {
        throw badRequest('Given entity does not respect Schema', { confirmPassword: 'isEqualToField' })
      }
      const account = db.accounts.find((a) => a.id === user.id)!
      if (account.password !== oldPassword) throw badRequest('Mot de passe invalide')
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
      writeSession({ ...readSession(), userId: null })
      return noContent()
    },
    { anonymous: true },
  ),
  mockApi.post(
    '/__mock/reset',
    () => {
      resetDb()
      return noContent()
    },
    { anonymous: true },
  ),
]
