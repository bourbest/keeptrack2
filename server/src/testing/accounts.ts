import { hashSync } from 'bcryptjs'
import { BCRYPT_COST } from '../auth/passwords'
import type { InjectOptions, LightMyRequestResponse } from 'fastify'
import { ObjectId } from 'mongodb'
import type { App } from '../app'
import { SESSION_COOKIE } from '../auth/session'
import type { UserAccountDoc } from '../db/collections'

// The seed's profiles (seed/accounts.ts, doc/conventions/permissions.md), fictitious, password `ok`.

export const TEST_PASSWORD = 'ok'

// At `BCRYPT_COST`: a lower cost would be rehashed (and written) on every sign-in.
const PASSWORD_HASH = hashSync(TEST_PASSWORD, BCRYPT_COST)

const CREATED_ON = new Date('2019-02-17T03:00:00.000Z')

export const testAccount = (
  username: string,
  roles: string[],
  fields: Partial<UserAccountDoc> = {},
): UserAccountDoc => ({
  _id: new ObjectId(),
  username,
  passwordHash: PASSWORD_HASH,
  firstName: 'Prénom',
  lastName: username,
  fullName: `Prénom ${username}`,
  organismRole: 'INTER',
  roles,
  isArchived: false,
  createdOn: CREATED_ON,
  modifiedOn: CREATED_ON,
  ...fields,
})

/** Fresh accounts (new ids) for a test file: insert them, then `signIn`. */
export const testAccounts = () => ({
  admin: testAccount(
    'admin',
    ['canCreateClientFiles', 'canInteractWithClient', 'formsManager', 'statsProducer', 'usersManager'],
    { firstName: 'Administrateur', fullName: 'Administrateur admin', organismRole: 'DIREC' },
  ),
  intervenant: testAccount('intervenant', ['canCreateClientFiles', 'canInteractWithClient']),
  saisie: testAccount('saisie', [], { organismRole: 'BENEV' }),
  coordo: testAccount('coordo', ['formsManager', 'statsProducer', 'usersManager', 'legacyRole'], {
    organismRole: 'ADJ.ADM',
    email: 'coordo@example.com',
  }),
})

export type Inject = (options: InjectOptions) => Promise<LightMyRequestResponse>

/** Signs `username` in (the app needs `signInRateLimit: 0`): its session token (`KT-Auth`). */
export const sessionToken = async (app: App, username: string) => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/authenticate',
    payload: { username, password: TEST_PASSWORD },
  })
  const token = response.cookies.find(({ name }) => name === SESSION_COOKIE)?.value
  if (response.statusCode !== 200 || !token) throw new Error(`signIn ${username}: ${response.statusCode}`)
  return token
}

/** Signs `username` in (the app needs `signInRateLimit: 0`): `inject` with its session cookie. */
export const signIn = async (app: App, username: string): Promise<Inject> => {
  const token = await sessionToken(app, username)
  return (options) => app.inject({ ...options, cookies: { [SESSION_COOKIE]: token } })
}
