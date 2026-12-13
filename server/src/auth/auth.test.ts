import { MIN_PASSWORD_LENGTH } from '@keeptrack/shared/passwords'
import { compare, getRounds, hashSync } from 'bcryptjs'
import type { FastifyRequest, InjectOptions, LightMyRequestResponse } from 'fastify'
import { decodeJwt, SignJWT } from 'jose'
import { ObjectId } from 'mongodb'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { type App, buildApp } from '../app'
import type { UserAccountDoc } from '../db/collections'
import { setupTestApp, testConfig } from '../testing/test-app'
import { assertNotBlocked, currentUser, notBlocked, requirePermission, withoutBlocked } from './guards'
import { BCRYPT_COST } from './passwords'
import { createSessions, SESSION_COOKIE } from './session'

// Fictitious accounts, as the seed's (password `ok`).
const PASSWORD_HASH = hashSync('ok', BCRYPT_COST)
const NEW_PASSWORD = 'nouveau-secret'
const BLOCKED = [new ObjectId(), new ObjectId()]
const T0 = new Date('2026-03-02T14:00:00.000Z')
const MINUTE = 60_000

const account = (username: string, fields: Partial<UserAccountDoc> = {}): UserAccountDoc => ({
  _id: new ObjectId(),
  username,
  passwordHash: PASSWORD_HASH,
  firstName: 'Prénom',
  lastName: username,
  fullName: `Prénom ${username}`,
  organismRole: 'INTERVENANT',
  roles: [],
  isArchived: false,
  createdOn: T0,
  modifiedOn: T0,
  ...fields,
})

const ACCOUNTS = {
  admin: account('admin', {
    roles: ['canCreateClientFiles', 'canInteractWithClient', 'formsManager', 'statsProducer', 'usersManager'],
  }),
  intervenant: account('intervenant', { roles: ['canCreateClientFiles', 'canInteractWithClient'] }),
  saisie: account('saisie', { organismRole: null }),
  desactive: account('desactive', { isArchived: true }),
}

let ip = 0
/** A distinct address per sign-in: the rate limit counts by IP. */
const nextIp = () => `10.0.${Math.floor(++ip / 250)}.${(ip % 250) + 1}`

const cookieOf = (response: LightMyRequestResponse) => response.cookies.find(({ name }) => name === SESSION_COOKIE)

const seed = async (app: App) => {
  await app.collections.userAccounts.insertMany(Object.values(ACCOUNTS))
  await app.collections.blockedFiles.insertMany(
    BLOCKED.map((clientId) => ({
      _id: new ObjectId(),
      userId: ACCOUNTS.intervenant._id,
      clientId,
      createdOn: T0,
      modifiedOn: T0,
    })),
  )
}

const signIn = (app: App, username: string, password = 'ok') =>
  app.inject({ method: 'POST', url: '/api/authenticate', payload: { username, password }, remoteAddress: nextIp() })

/** Signs in and returns the session cookie's value. */
const sessionOf = async (app: App, username: string) => {
  const response = await signIn(app, username)
  expect(response.statusCode).toBe(200)
  return cookieOf(response)!.value
}

const withSession = (token: string, options: InjectOptions): InjectOptions => ({
  ...options,
  cookies: { [SESSION_COOKIE]: token },
})

/** Test routes behind the same session hook and guards as the API. */
const addProbeRoutes = (app: App, config: ReturnType<typeof testConfig>) => {
  const sessions = createSessions(config)
  void app.register(
    (scope, _options, done) => {
      scope.addHook('onRequest', sessions.requireSession)
      scope.get('/whoami', (request) => {
        const { id, roles, permissions, blockedClientIds } = currentUser(request)
        return { id, roles, permissions, blocked: [...blockedClientIds] }
      })
      scope.get('/accounts', { preHandler: requirePermission('accounts.manage') }, () => ({}))
      void scope.register((module, _moduleOptions, moduleDone) => {
        module.addHook(
          'preHandler',
          requirePermission({ read: 'clientFiles.readContent', write: 'clientFiles.access' }),
        )
        module.get('/files', () => ({}))
        module.post('/files', () => ({}))
        moduleDone()
      })
      scope.get<{ Params: { id: string } }>('/clients/:id', (request) => {
        assertNotBlocked(currentUser(request), request.params.id)
        return {}
      })
      done()
    },
    { prefix: '/probe' },
  )
}

describe('auth', () => {
  let app: App
  const config = testConfig()

  beforeAll(async () => {
    app = buildApp(config)
    addProbeRoutes(app, config)
    await app.ready()
    await seed(app)
  })
  afterAll(async () => {
    await app.db.dropDatabase()
    await app.close()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  /** Fakes `Date` only (jose, the recheck, the rate limit): Mongo's and Fastify's timers keep running. */
  const setClock = (time: Date | number) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(time)
  }

  describe('POST /authenticate', () => {
    it('signs in: session cookie, and the account without its hash, with its blocked files', async () => {
      const response = await signIn(app, 'intervenant')

      expect(response.statusCode).toBe(200)
      const { intervenant } = ACCOUNTS
      expect(response.json()).toEqual({
        success: true,
        user: {
          id: intervenant._id.toHexString(),
          username: 'intervenant',
          firstName: 'Prénom',
          lastName: 'intervenant',
          organismRole: 'INTERVENANT',
          roles: intervenant.roles,
          isArchived: false,
          createdOn: T0.toISOString(),
          modifiedOn: T0.toISOString(),
          blockedFiles: BLOCKED.map((id) => id.toHexString()),
        },
      })
      expect(cookieOf(response)).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/' })
      expect(cookieOf(response)?.secure).toBeUndefined()
    })

    it('puts the account, its rights and blocked files in the token, ending SESSION_HOURS after the sign-in', async () => {
      setClock(T0)
      const claims = decodeJwt(await sessionOf(app, 'intervenant'))

      expect(claims).toMatchObject({
        sub: ACCOUNTS.intervenant._id.toHexString(),
        username: 'intervenant',
        firstName: 'Prénom',
        lastName: 'intervenant',
        organismRole: 'INTERVENANT',
        roles: ACCOUNTS.intervenant.roles,
        blockedFiles: BLOCKED.map((id) => id.toHexString()),
        authAt: T0.getTime(),
        iat: T0.getTime() / 1000,
        exp: T0.getTime() / 1000 + 24 * 3600,
      })
    })

    it('refuses a wrong password or an unknown username', async () => {
      for (const response of [await signIn(app, 'admin', 'wrong'), await signIn(app, 'nobody')]) {
        expect(response.statusCode).toBe(401)
        expect(response.json()).toEqual({
          message: 'Code utilisateur ou mot de passe invalide',
          code: 'invalidCredentials',
        })
        expect(cookieOf(response)).toBeUndefined()
      }
    })

    it('checks the password before the account state', async () => {
      const wrong = await signIn(app, 'desactive', 'wrong')
      expect(wrong.statusCode).toBe(401)
      expect(wrong.json()).toMatchObject({ code: 'invalidCredentials' })

      const right = await signIn(app, 'desactive')
      expect(right.statusCode).toBe(401)
      expect(right.json()).toEqual({ message: 'Le compte a été désactivé', code: 'accountDisabled' })
      expect(cookieOf(right)).toBeUndefined()
    })

    it('raises a hash below BCRYPT_COST (the old server: 8) on sign-in, same password, the other sessions kept', async () => {
      setClock(T0)
      const user = account('ancien-hash', { passwordHash: hashSync('ok', 8) })
      await app.collections.userAccounts.insertOne(user)
      const other = await sessionOf(app, user.username)

      const stored = await app.collections.userAccounts.findOne({ _id: user._id })
      expect(getRounds(stored!.passwordHash)).toBe(BCRYPT_COST)
      expect(await compare('ok', stored!.passwordHash)).toBe(true)
      expect(stored?.passwordChangedOn).toBeUndefined()
      setClock(T0.getTime() + 6 * MINUTE)
      expect((await app.inject(withSession(other, { method: 'GET', url: '/probe/whoami' }))).statusCode).toBe(200)
      expect((await signIn(app, user.username)).statusCode).toBe(200)
      expect((await signIn(app, user.username, 'wrong')).statusCode).toBe(401)
    })

    it('leaves a low-cost hash as it is on a refused sign-in', async () => {
      const passwordHash = hashSync('ok', 8)
      const user = account('ancien-refuse', { passwordHash })
      const archived = account('ancien-archive', { passwordHash, isArchived: true })
      await app.collections.userAccounts.insertMany([user, archived])

      expect((await signIn(app, user.username, 'wrong')).statusCode).toBe(401)
      expect((await signIn(app, archived.username)).statusCode).toBe(401)

      for (const { _id } of [user, archived]) {
        expect((await app.collections.userAccounts.findOne({ _id }))?.passwordHash).toBe(passwordHash)
      }
    })

    it('does not overwrite a password changed between the check and the rehash', async () => {
      const user = account('ancien-concurrent', { passwordHash: hashSync('ok', 8) })
      await app.collections.userAccounts.insertOne(user)
      const changed = hashSync(NEW_PASSWORD, BCRYPT_COST)
      const accounts = app.collections.userAccounts
      const findOne = accounts.findOne.bind(accounts)
      vi.spyOn(accounts, 'findOne').mockImplementationOnce(async (...args: Parameters<typeof findOne>) => {
        const found = await findOne(...args)
        await accounts.updateOne({ _id: user._id }, { $set: { passwordHash: changed } })
        return found
      })

      expect((await signIn(app, user.username)).statusCode).toBe(200)

      expect((await accounts.findOne({ _id: user._id }))?.passwordHash).toBe(changed)
    })

    it('answers a malformed body with a 400', async () => {
      const response = await app.inject({ method: 'POST', url: '/api/authenticate', payload: { username: 'admin' } })
      expect(response.statusCode).toBe(400)
    })

    it(`limits the sign-in attempts to SIGN_IN_RATE_LIMIT a minute per IP`, async () => {
      const attempt = () =>
        app.inject({
          method: 'POST',
          url: '/api/authenticate',
          payload: { username: 'admin', password: 'wrong' },
          remoteAddress: '192.0.2.1',
        })
      for (let i = 0; i < config.signInRateLimit; i++) expect((await attempt()).statusCode).toBe(401)

      const refused = await attempt()
      expect(refused.statusCode).toBe(429)
      expect(Object.keys(refused.json())).toEqual(['message'])
      expect((await signIn(app, 'admin')).statusCode).toBe(200)
    })
  })

  describe('session', () => {
    it('answers 401 without a session on every API route but the sign-in', async () => {
      for (const options of [
        { method: 'GET', url: '/api/me' },
        { method: 'POST', url: '/api/my-account/change-password', payload: {} },
      ] satisfies InjectOptions[]) {
        const response = await app.inject(options)
        expect(response.statusCode).toBe(401)
        expect(response.json()).toEqual({ message: 'Not authenticated' })
      }
    })

    it('refuses a forged token and clears the cookie', async () => {
      const token = await sessionOf(app, 'saisie')
      const [header, payload] = token.split('.')
      const forged = `${header}.${payload}.${'A'.repeat(43)}`

      const response = await app.inject(withSession(forged, { method: 'GET', url: '/probe/whoami' }))

      expect(response.statusCode).toBe(401)
      expect(cookieOf(response)).toMatchObject({ value: '', path: '/', httpOnly: true, sameSite: 'Strict' })
      expect(cookieOf(response)?.expires?.getTime()).toBe(0)
    })

    it('refuses a token signed with the secret but another algorithm', async () => {
      const token = await sessionOf(app, 'saisie')
      const resigned = await new SignJWT(decodeJwt(token))
        .setProtectedHeader({ alg: 'HS512' })
        .sign(new TextEncoder().encode(config.jwtSecret))

      const response = await app.inject(withSession(resigned, { method: 'GET', url: '/probe/whoami' }))

      expect(response.statusCode).toBe(401)
    })

    it('ends SESSION_HOURS after the sign-in', async () => {
      setClock(T0)
      const token = await sessionOf(app, 'saisie')

      setClock(T0.getTime() + 24 * 60 * MINUTE + 1000)
      const response = await app.inject(withSession(token, { method: 'GET', url: '/probe/whoami' }))

      expect(response.statusCode).toBe(401)
    })

    it('trusts the token without reading the account for RECHECK_MINUTES', async () => {
      setClock(T0)
      const user = account('pas-encore-relu', { roles: ['canInteractWithClient'] })
      await app.collections.userAccounts.insertOne(user)
      const token = await sessionOf(app, user.username)
      await app.collections.userAccounts.updateOne({ _id: user._id }, { $set: { roles: [], isArchived: true } })

      setClock(T0.getTime() + 4 * MINUTE)
      const response = await app.inject(withSession(token, { method: 'GET', url: '/probe/whoami' }))

      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({
        roles: ['canInteractWithClient'],
        permissions: ['clientFiles.readContent'],
      })
      expect(cookieOf(response)).toBeUndefined()
    })

    it('rechecks only a token strictly older than RECHECK_MINUTES', async () => {
      setClock(T0)
      const user = account('relu-a-la-limite')
      await app.collections.userAccounts.insertOne(user)
      const token = await sessionOf(app, user.username)
      await app.collections.userAccounts.updateOne({ _id: user._id }, { $set: { isArchived: true } })

      setClock(T0.getTime() + 5 * MINUTE)
      const response = await app.inject(withSession(token, { method: 'GET', url: '/probe/whoami' }))

      expect(response.statusCode).toBe(200)
      expect(cookieOf(response)).toBeUndefined()
    })

    it('refuses a token whose subject is not exactly an account id', async () => {
      const token = await sessionOf(app, 'saisie')
      const claims = decodeJwt(token)
      for (const forgedSub of [`x${claims.sub}`, `${claims.sub}x`]) {
        const forged = await new SignJWT({ ...claims, sub: forgedSub })
          .setProtectedHeader({ alg: 'HS256' })
          .sign(new TextEncoder().encode(config.jwtSecret))

        const response = await app.inject(withSession(forged, { method: 'GET', url: '/probe/whoami' }))

        expect(response.statusCode).toBe(401)
      }
    })

    it('puts only the blocked files of the signed-in user in the token', async () => {
      const token = await sessionOf(app, 'saisie')

      expect(decodeJwt(token)).toMatchObject({ blockedFiles: [] })
    })

    it('reads the account again past RECHECK_MINUTES: current rights and blocked files, same session end', async () => {
      setClock(T0)
      const user = account('droits-changes', { roles: ['canInteractWithClient'] })
      await app.collections.userAccounts.insertOne(user)
      const token = await sessionOf(app, user.username)
      const blocked = new ObjectId()
      await app.collections.userAccounts.updateOne({ _id: user._id }, { $set: { roles: ['usersManager'] } })
      await app.collections.blockedFiles.insertOne({
        _id: new ObjectId(),
        userId: user._id,
        clientId: blocked,
        createdOn: T0,
        modifiedOn: T0,
      })

      setClock(T0.getTime() + 6 * MINUTE)
      const response = await app.inject(withSession(token, { method: 'GET', url: '/probe/whoami' }))

      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({
        roles: ['usersManager'],
        permissions: ['accounts.manage'],
        blocked: [blocked.toHexString()],
      })
      const reissued = decodeJwt(cookieOf(response)!.value)
      expect(reissued).toMatchObject({
        roles: ['usersManager'],
        blockedFiles: [blocked.toHexString()],
        authAt: T0.getTime(),
        iat: T0.getTime() / 1000 + 6 * 60,
        exp: decodeJwt(token).exp,
      })
    })

    it('ends the session of an archived account at the recheck', async () => {
      setClock(T0)
      const user = account('archive-plus-tard')
      await app.collections.userAccounts.insertOne(user)
      const token = await sessionOf(app, user.username)
      await app.collections.userAccounts.updateOne({ _id: user._id }, { $set: { isArchived: true } })

      setClock(T0.getTime() + 6 * MINUTE)
      const response = await app.inject(withSession(token, { method: 'GET', url: '/probe/whoami' }))

      expect(response.statusCode).toBe(401)
      expect(response.json()).toEqual({ message: 'Not authenticated' })
      expect(cookieOf(response)?.value).toBe('')
    })
  })

  describe('legacy accounts', () => {
    it('keeps the session of an account without names (null or missing) or organism role', async () => {
      setClock(T0)
      const user = account('sans-nom')
      await app.collections.userAccounts.insertOne({
        ...user,
        firstName: null,
        lastName: undefined,
        organismRole: undefined,
      } as unknown as UserAccountDoc)
      const token = await sessionOf(app, user.username)

      expect(decodeJwt(token)).toMatchObject({ firstName: '', lastName: '', organismRole: null })
      expect((await app.inject(withSession(token, { method: 'GET', url: '/probe/whoami' }))).statusCode).toBe(200)
      setClock(T0.getTime() + 6 * MINUTE)
      const rechecked = await app.inject(withSession(token, { method: 'GET', url: '/probe/whoami' }))
      expect(rechecked.statusCode).toBe(200)
      const reissued = cookieOf(rechecked)!.value
      expect((await app.inject(withSession(reissued, { method: 'GET', url: '/api/me' }))).statusCode).toBe(200)
    })
  })

  describe('legacy accounts with malformed roles', () => {
    it('keeps the session of an account whose organism role or roles are not text', async () => {
      const mixed = account('roles-mixtes')
      await app.collections.userAccounts.insertOne({
        ...mixed,
        organismRole: 5,
        roles: ['canInteractWithClient', 7, null],
      } as unknown as UserAccountDoc)
      const lone = account('role-seul')
      await app.collections.userAccounts.insertOne({
        ...lone,
        roles: 'canInteractWithClient',
      } as unknown as UserAccountDoc)

      const token = await sessionOf(app, mixed.username)
      expect(decodeJwt(token)).toMatchObject({ organismRole: null, roles: ['canInteractWithClient'] })
      expect((await app.inject(withSession(token, { method: 'GET', url: '/probe/whoami' }))).statusCode).toBe(200)
      const loneToken = await sessionOf(app, lone.username)
      expect(decodeJwt(loneToken)).toMatchObject({ roles: [] })
      expect((await app.inject(withSession(loneToken, { method: 'GET', url: '/probe/whoami' }))).statusCode).toBe(200)
    })
  })

  describe('GET /me', () => {
    it('reads the account again, reissues the cookie and answers the user as the sign-in', async () => {
      setClock(T0)
      const token = await sessionOf(app, 'intervenant')

      setClock(T0.getTime() + MINUTE)
      const response = await app.inject(withSession(token, { method: 'GET', url: '/api/me' }))

      expect(response.statusCode).toBe(200)
      expect(response.json()).toEqual((await signIn(app, 'intervenant')).json())
      expect(cookieOf(response)).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/' })
      expect(decodeJwt(cookieOf(response)!.value)).toMatchObject({ authAt: T0.getTime(), exp: decodeJwt(token).exp })
    })

    it('answers 401 for an account archived since the sign-in, even within RECHECK_MINUTES', async () => {
      const user = account('archive-me')
      await app.collections.userAccounts.insertOne(user)
      const token = await sessionOf(app, user.username)
      await app.collections.userAccounts.updateOne({ _id: user._id }, { $set: { isArchived: true } })

      const response = await app.inject(withSession(token, { method: 'GET', url: '/api/me' }))

      expect(response.statusCode).toBe(401)
      expect(cookieOf(response)?.value).toBe('')
    })
  })

  describe('DELETE /authenticate', () => {
    it('clears the cookie, with or without a session', async () => {
      const token = await sessionOf(app, 'saisie')
      for (const options of [
        withSession(token, { method: 'DELETE', url: '/api/authenticate' }),
        { method: 'DELETE', url: '/api/authenticate' } satisfies InjectOptions,
      ]) {
        const response = await app.inject(options)
        expect(response.statusCode).toBe(200)
        expect(response.json()).toEqual({})
        expect(cookieOf(response)).toMatchObject({ value: '', path: '/' })
      }
    })
  })

  describe('POST /my-account/change-password', () => {
    const change = (token: string, payload: Record<string, unknown>) =>
      app.inject(withSession(token, { method: 'POST', url: '/api/my-account/change-password', payload }))

    it('refuses a wrong current password with invalidPassword', async () => {
      const token = await sessionOf(app, 'saisie')

      const response = await change(token, {
        oldPassword: 'wrong',
        newPassword: NEW_PASSWORD,
        confirmPassword: NEW_PASSWORD,
      })

      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({ message: 'Mot de passe invalide', code: 'invalidPassword' })
    })

    it('refuses a confirmation that differs, as the mock', async () => {
      const token = await sessionOf(app, 'saisie')

      const response = await change(token, { oldPassword: 'ok', newPassword: NEW_PASSWORD, confirmPassword: 'autre' })

      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({
        message: 'Given entity does not respect Schema',
        errors: { confirmPassword: 'isEqualToField' },
      })
    })

    it('refuses a new password shorter than MIN_PASSWORD_LENGTH, the stored one kept', async () => {
      const token = await sessionOf(app, 'saisie')
      const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1)

      const response = await change(token, { oldPassword: 'ok', newPassword: short, confirmPassword: short })

      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({
        message: 'Given entity does not respect Schema',
        errors: { newPassword: 'minLength' },
      })
      const stored = await app.collections.userAccounts.findOne({ _id: ACCOUNTS.saisie._id })
      expect(stored?.passwordHash).toBe(PASSWORD_HASH)
    })

    it('answers a body without a field with a 400', async () => {
      const token = await sessionOf(app, 'saisie')

      const response = await change(token, { newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD })

      expect(response.statusCode).toBe(400)
    })

    it('answers 401 and clears the cookie once the account is deleted', async () => {
      const gone = account('supprime')
      await app.collections.userAccounts.insertOne(gone)
      const token = await sessionOf(app, gone.username)
      await app.collections.userAccounts.deleteOne({ _id: gone._id })

      const response = await change(token, {
        oldPassword: 'ok',
        newPassword: NEW_PASSWORD,
        confirmPassword: NEW_PASSWORD,
      })

      expect(response.statusCode).toBe(401)
      expect(response.json()).toEqual({ message: 'Not authenticated' })
      expect(cookieOf(response)?.value).toBe('')
    })

    it('changes the password (bcrypt, BCRYPT_COST), keeps this session and ends the others at their recheck', async () => {
      setClock(T0)
      const user = account('change-mdp')
      await app.collections.userAccounts.insertOne(user)
      const current = await sessionOf(app, user.username)
      const other = await sessionOf(app, user.username)

      setClock(T0.getTime() + MINUTE)
      const response = await change(current, {
        oldPassword: 'ok',
        newPassword: NEW_PASSWORD,
        confirmPassword: NEW_PASSWORD,
      })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toEqual({})
      const stored = await app.collections.userAccounts.findOne({ _id: user._id })
      expect(getRounds(stored!.passwordHash)).toBe(BCRYPT_COST)
      expect(await compare(NEW_PASSWORD, stored!.passwordHash)).toBe(true)
      expect(stored?.passwordChangedOn).toEqual(new Date(T0.getTime() + MINUTE))
      const kept = cookieOf(response)!.value
      expect(decodeJwt(kept)).toMatchObject({ authAt: T0.getTime() + MINUTE, exp: decodeJwt(current).exp })

      // The other session goes on until its recheck (accepted limit), then ends.
      setClock(T0.getTime() + 2 * MINUTE)
      expect((await app.inject(withSession(other, { method: 'GET', url: '/probe/whoami' }))).statusCode).toBe(200)
      setClock(T0.getTime() + 7 * MINUTE)
      expect((await app.inject(withSession(other, { method: 'GET', url: '/probe/whoami' }))).statusCode).toBe(401)
      const keptResponse = await app.inject(withSession(kept, { method: 'GET', url: '/probe/whoami' }))
      expect(keptResponse.statusCode).toBe(200)
      expect(cookieOf(keptResponse)).toBeDefined()

      expect((await signIn(app, user.username, 'ok')).statusCode).toBe(401)
      expect((await signIn(app, user.username, NEW_PASSWORD)).statusCode).toBe(200)
    })
  })

  describe('guards', () => {
    it('requires a permission on a route', async () => {
      const saisie = await sessionOf(app, 'saisie')
      const admin = await sessionOf(app, 'admin')

      const refused = await app.inject(withSession(saisie, { method: 'GET', url: '/probe/accounts' }))
      expect(refused.statusCode).toBe(403)
      expect(refused.json()).toEqual({ message: 'Access denied' })
      expect((await app.inject(withSession(admin, { method: 'GET', url: '/probe/accounts' }))).statusCode).toBe(200)
    })

    it('requires the read permission on GET and the write permission on other methods', async () => {
      const readOnly = account('lecture', { roles: ['canInteractWithClient'] })
      await app.collections.userAccounts.insertOne(readOnly)
      const token = await sessionOf(app, readOnly.username)

      expect((await app.inject(withSession(token, { method: 'GET', url: '/probe/files' }))).statusCode).toBe(200)
      expect((await app.inject(withSession(token, { method: 'POST', url: '/probe/files' }))).statusCode).toBe(403)
      const saisie = await sessionOf(app, 'saisie')
      expect((await app.inject(withSession(saisie, { method: 'GET', url: '/probe/files' }))).statusCode).toBe(403)
    })

    it('takes a HEAD for a read', async () => {
      const readOnly = account('lecture-head', { roles: ['canInteractWithClient'] })
      await app.collections.userAccounts.insertOne(readOnly)
      const token = await sessionOf(app, readOnly.username)

      expect((await app.inject(withSession(token, { method: 'HEAD', url: '/probe/files' }))).statusCode).toBe(200)
    })

    it('answers 403 on a resource tied to a blocked client file', async () => {
      const token = await sessionOf(app, 'intervenant')

      const blocked = await app.inject(
        withSession(token, { method: 'GET', url: `/probe/clients/${BLOCKED[0].toHexString()}` }),
      )
      expect(blocked.statusCode).toBe(403)
      expect(blocked.json()).toEqual({ message: 'access forbidden' })
      const upperCase = await app.inject(
        withSession(token, { method: 'GET', url: `/probe/clients/${BLOCKED[0].toHexString().toUpperCase()}` }),
      )
      expect(upperCase.statusCode).toBe(403)
      const other = await app.inject(
        withSession(token, { method: 'GET', url: `/probe/clients/${new ObjectId().toHexString()}` }),
      )
      expect(other.statusCode).toBe(200)
    })
  })
})

describe('sign-in rate limit behind a proxy', () => {
  const app = setupTestApp({ trustProxy: 1, signInRateLimit: 3 })
  const PROXY = '10.1.0.1'

  const attempt = (forwardedFor: string) =>
    app().inject({
      method: 'POST',
      url: '/api/authenticate',
      payload: { username: 'nobody', password: 'wrong' },
      remoteAddress: PROXY,
      headers: { 'x-forwarded-for': forwardedFor },
    })

  it('counts the address the proxy saw, whatever the client forged in X-Forwarded-For', async () => {
    for (let i = 0; i < 3; i++) expect((await attempt(`203.0.113.${i}, 198.51.100.7`)).statusCode).toBe(401)

    expect((await attempt('203.0.113.99, 198.51.100.7')).statusCode).toBe(429)
    expect((await attempt('198.51.100.8')).statusCode).toBe(401)
  })
})

describe('sign-in rate limit without a proxy', () => {
  const app = setupTestApp({ signInRateLimit: 2 })

  it('ignores X-Forwarded-For', async () => {
    const attempt = (forwardedFor: string) =>
      app().inject({
        method: 'POST',
        url: '/api/authenticate',
        payload: { username: 'nobody', password: 'wrong' },
        remoteAddress: '192.0.2.50',
        headers: { 'x-forwarded-for': forwardedFor },
      })

    expect((await attempt('203.0.113.1')).statusCode).toBe(401)
    expect((await attempt('203.0.113.2')).statusCode).toBe(401)
    expect((await attempt('203.0.113.3')).statusCode).toBe(429)
  })
})

describe('sign-in without rate limit', () => {
  const app = setupTestApp({ signInRateLimit: 0 })

  it('never answers 429 when SIGN_IN_RATE_LIMIT is 0', async () => {
    for (let i = 0; i < 15; i++) {
      const response = await app().inject({
        method: 'POST',
        url: '/api/authenticate',
        payload: { username: 'nobody', password: 'wrong' },
        remoteAddress: '192.0.2.60',
      })
      expect(response.statusCode).toBe(401)
    }
  })
})

describe('session token size', () => {
  const LIMIT = 3.5 * 1024
  let app: App
  const warnings: { line: Record<string, unknown>; message: string }[] = []

  beforeAll(async () => {
    app = buildApp(testConfig())
    // Records what the request's logger is given (the level is `silent`: nothing is written).
    app.addHook('onRequest', (request, _reply, done) => {
      request.log.warn = ((line: Record<string, unknown>, message: string) => {
        warnings.push({ line, message })
      }) as never
      done()
    })
    await app.ready()
  })
  afterAll(async () => {
    await app.db.dropDatabase()
    await app.close()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const signedUp = async (username: string) => {
    const user = account(username)
    await app.collections.userAccounts.insertOne(user)
    return user
  }

  /** Signs `user` in with a role as long as needed for a token of exactly `length` characters (fixed clock). */
  const signInWithTokenOf = async (user: UserAccountDoc, length: number) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(T0)
    let padding = Math.ceil(((length - 400) * 3) / 4)
    for (let attempt = 0; attempt < 20; attempt++) {
      await app.collections.userAccounts.updateOne({ _id: user._id }, { $set: { roles: ['r'.repeat(padding)] } })
      warnings.length = 0
      const size = cookieOf(await signIn(app, user.username))!.value.length
      if (size === length) return
      padding += length - size
    }
    throw new Error(`no token of ${length} characters`)
  }

  it('logs no warning for a small token', async () => {
    await signedUp('petit-jeton')

    const response = await signIn(app, 'petit-jeton')

    expect(response.statusCode).toBe(200)
    expect(warnings).toEqual([])
  })

  it('logs no warning for a token of 3.5 KB', async () => {
    await signInWithTokenOf(await signedUp('jeton-a-la-limite'), LIMIT)

    expect(warnings).toEqual([])
  })

  it('logs a warning for a token over 3.5 KB, with its size and the user', async () => {
    const user = await signedUp('gros-jeton')

    await signInWithTokenOf(user, LIMIT + 1)

    expect(warnings).toEqual([
      { line: { bytes: LIMIT + 1, userId: user._id.toHexString() }, message: 'session token larger than 3.5 KB' },
    ])
  })
})

describe('auth with HTTPS_ONLY', () => {
  const app = setupTestApp({ httpsOnly: true, trustProxy: 1 })

  it('marks the session cookie Secure', async () => {
    await app().collections.userAccounts.insertOne(ACCOUNTS.saisie)
    const https = { 'x-forwarded-proto': 'https' }

    const response = await app().inject({
      method: 'POST',
      url: '/api/authenticate',
      headers: https,
      payload: { username: 'saisie', password: 'ok' },
    })

    expect(response.statusCode).toBe(200)
    expect(cookieOf(response)).toMatchObject({ secure: true, httpOnly: true, sameSite: 'Strict', path: '/' })
    const signOut = await app().inject({ method: 'DELETE', url: '/api/authenticate', headers: https })
    expect(cookieOf(signOut)).toMatchObject({ value: '', secure: true })
  })
})

describe('currentUser', () => {
  it('refuses a request without a session', () => {
    expect(() => currentUser({ user: null } as FastifyRequest)).toThrow(
      'currentUser: no session on this route (anonymous route?)',
    )
  })
})

describe('blocked files helpers', () => {
  const app = setupTestApp()
  const user = {
    id: '',
    _id: new ObjectId(),
    username: 'u',
    firstName: '',
    lastName: '',
    organismRole: null,
    roles: [],
    permissions: [],
    blockedClientIds: new Set(BLOCKED.map((id) => id.toHexString())),
  }

  it('leaves blocked client files out of a batch', () => {
    const free = new ObjectId()
    expect(withoutBlocked(user, [BLOCKED[0], free])).toEqual([free])
    expect(withoutBlocked(user, [BLOCKED[1].toHexString(), free.toHexString()])).toEqual([free.toHexString()])
  })

  it('filters a list on both stored forms of a client id', async () => {
    const documents = app().db.collection<{ _id: ObjectId; clientId: ObjectId | string | null }>('Filtered')
    const free = new ObjectId()
    await documents.insertMany([
      { _id: new ObjectId(), clientId: BLOCKED[0] },
      { _id: new ObjectId(), clientId: BLOCKED[1].toHexString() },
      { _id: new ObjectId(), clientId: free },
      { _id: new ObjectId(), clientId: null },
    ])

    const kept = await documents.find(notBlocked(user)).toArray()

    expect(kept.map(({ clientId }) => clientId)).toEqual([free, null])
    expect(notBlocked({ ...user, blockedClientIds: new Set() })).toEqual({})
  })
})
