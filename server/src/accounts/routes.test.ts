import { MIN_PASSWORD_LENGTH } from '@keeptrack/shared/passwords'
import { compare, getRounds } from 'bcryptjs'
import { MongoServerError, ObjectId } from 'mongodb'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { BCRYPT_COST } from '../auth/passwords'
import { SESSION_COOKIE } from '../auth/session'
import { type Inject, signIn, testAccount, testAccounts } from '../testing/accounts'
import { setupTestApp } from '../testing/test-app'

const newAccount = (fields: Record<string, unknown> = {}) => ({
  username: 'nouveau',
  firstName: 'Léa',
  lastName: 'Fortin',
  organismRole: 'STAG',
  roles: ['canInteractWithClient'],
  isArchived: false,
  password: 'secret-long',
  confirmPassword: 'secret-long',
  ...fields,
})

describe('accounts', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  const accounts = testAccounts()
  const archived = testAccount('ancien', [], { firstName: 'Zoé', lastName: 'Ancien', isArchived: true })
  const others = [
    testAccount('camille', [], { firstName: 'Camille', lastName: 'Tremblay', fullName: 'Camille Tremblay' }),
    testAccount('elodie', [], { firstName: 'Élodie', lastName: 'Gagnon', fullName: 'Élodie Gagnon' }),
  ]
  let admin: Inject
  let intervenant: Inject
  let saisie: Inject

  const stored = (username: string) => app().collections.userAccounts.findOne({ username })

  beforeAll(async () => {
    await app().collections.userAccounts.insertMany([...Object.values(accounts), archived, ...others])
    ;[admin, intervenant, saisie] = await Promise.all(
      ['admin', 'intervenant', 'saisie'].map((username) => signIn(app(), username)),
    )
  })

  describe('rights', () => {
    const id = () => accounts.saisie._id.toHexString()

    it.each([
      ['GET', '/api/accounts'],
      ['GET', `/api/accounts/:id`],
      ['POST', '/api/accounts'],
      ['PUT', `/api/accounts/:id`],
      ['POST', '/api/accounts/archive'],
      ['POST', '/api/accounts/restore'],
    ] as const)('%s %s needs accounts.manage, before validating the body', async (method, url) => {
      for (const user of [intervenant, saisie]) {
        const response = await user({ method, url: url.replace(':id', id()), payload: { invalid: true } })
        expect(response.statusCode).toBe(403)
        expect(response.json()).toEqual({ message: 'Access denied' })
      }
    })

    it('needs a session', async () => {
      expect((await app().inject({ method: 'GET', url: '/api/accounts' })).statusCode).toBe(401)
    })
  })

  describe('GET /accounts', () => {
    const list = async (query = '') => {
      const response = await admin({ method: 'GET', url: `/api/accounts${query}` })
      expect(response.statusCode).toBe(200)
      return response.json<{ totalCount: number; entities: Record<string, unknown>[] }>()
    }

    it('lists the active accounts, without hash nor fullName', async () => {
      const { totalCount, entities } = await list()
      expect(totalCount).toBe(6)
      expect(entities.map(({ username }) => username)).not.toContain('ancien')
      const coordo = entities.find(({ username }) => username === 'coordo')
      expect(coordo).toEqual({
        id: accounts.coordo._id.toHexString(),
        username: 'coordo',
        firstName: 'Prénom',
        lastName: 'coordo',
        organismRole: 'ADJ.ADM',
        roles: ['formsManager', 'statsProducer', 'usersManager', 'legacyRole'],
        isArchived: false,
        email: 'coordo@example.com',
        createdOn: '2019-02-17T03:00:00.000Z',
        modifiedOn: '2019-02-17T03:00:00.000Z',
      })
    })

    it('lists the archived ones on demand', async () => {
      expect((await list('?isArchived=true')).entities.map(({ username }) => username)).toEqual(['ancien'])
    })

    it('searches the full name from its start, case and accents ignored', async () => {
      expect((await list('?contains=elo')).entities.map(({ username }) => username)).toEqual(['elodie'])
      expect((await list('?contains=CAMILLE%20T')).entities.map(({ username }) => username)).toEqual(['camille'])
      expect((await list('?contains=tremblay')).totalCount).toBe(0)
    })

    it('sorts by full name and paginates', async () => {
      const page = await list('?sortby=fullname&sortdirection=desc&limit=2&page=1')
      expect(page.totalCount).toBe(6)
      expect(page.entities.map(({ username }) => username)).toEqual(['saisie', 'intervenant'])
      const next = await list('?sortby=fullname&sortdirection=desc&limit=2&page=3')
      expect(next.entities.map(({ username }) => username)).toEqual(['camille', 'admin'])
    })

    it('refuses invalid parameters', async () => {
      const filters = await admin({ method: 'GET', url: '/api/accounts?isArchived=yes' })
      expect(filters.statusCode).toBe(400)
      expect(filters.json()).toMatchObject({ message: 'Invalid filters parameters' })
      const pagination = await admin({ method: 'GET', url: '/api/accounts?sortby=username' })
      expect(pagination.statusCode).toBe(400)
      expect(pagination.json()).toEqual({ message: 'Invalid pagination parameters' })
    })
  })

  describe('GET /accounts/:id', () => {
    it('returns the account without its hash', async () => {
      const response = await admin({ method: 'GET', url: `/api/accounts/${accounts.saisie._id.toHexString()}` })
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({ id: accounts.saisie._id.toHexString(), username: 'saisie' })
      expect(response.json()).not.toHaveProperty('passwordHash')
      expect(response.json()).not.toHaveProperty('passwordChangedOn')
      expect(response.json()).not.toHaveProperty('fullName')
    })

    it('404 for an unknown id or a malformed one, as the mock', async () => {
      expect((await admin({ method: 'GET', url: `/api/accounts/${new ObjectId().toHexString()}` })).statusCode).toBe(
        404,
      )
      expect((await admin({ method: 'GET', url: '/api/accounts/nope' })).statusCode).toBe(404)
    })
  })

  describe('POST /accounts', () => {
    it('creates the account with the old stored types, and it can sign in', async () => {
      const response = await admin({
        method: 'POST',
        url: '/api/accounts',
        payload: newAccount({ email: 'x@example.com', isSystem: true, passwordHash: 'forged' }),
      })
      expect(response.statusCode).toBe(200)
      const body = response.json<Record<string, unknown>>()
      expect(body).toEqual({
        id: expect.stringMatching(/^[0-9a-f]{24}$/) as string,
        username: 'nouveau',
        firstName: 'Léa',
        lastName: 'Fortin',
        organismRole: 'STAG',
        roles: ['canInteractWithClient'],
        isArchived: false,
        createdOn: expect.any(String) as string,
        modifiedOn: body.createdOn,
      })

      const doc = (await stored('nouveau'))!
      expect(doc._id.toHexString()).toBe(body.id)
      expect(doc.createdOn).toBeInstanceOf(Date)
      expect(doc.modifiedOn).toBeInstanceOf(Date)
      expect(doc.passwordChangedOn).toBeInstanceOf(Date)
      expect(doc.fullName).toBe('Léa Fortin')
      expect(getRounds(doc.passwordHash)).toBe(BCRYPT_COST)
      expect(await compare('secret-long', doc.passwordHash)).toBe(true)
      expect(Object.keys(doc).sort()).toEqual(
        [
          '_id',
          'username',
          'firstName',
          'lastName',
          'fullName',
          'organismRole',
          'roles',
          'isArchived',
          'createdOn',
          'modifiedOn',
          'passwordHash',
          'passwordChangedOn',
        ].sort(),
      )

      const signedIn = await app().inject({
        method: 'POST',
        url: '/api/authenticate',
        payload: { username: 'nouveau', password: 'secret-long' },
      })
      expect(signedIn.statusCode).toBe(200)
    })

    it('refuses a taken username (frontend: errors.username)', async () => {
      const response = await admin({
        method: 'POST',
        url: '/api/accounts',
        payload: newAccount({ username: 'saisie' }),
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({
        message: 'Given entity does not respect Schema',
        code: 'duplicateKey',
        errors: { username: 'unique' },
      })
    })

    it('refuses a username taken since the check the same way, and creates nothing', async () => {
      vi.spyOn(app().collections.userAccounts, 'insertOne').mockRejectedValueOnce(
        new MongoServerError({ message: 'E11000 duplicate key error', code: 11000 }),
      )
      const response = await admin({
        method: 'POST',
        url: '/api/accounts',
        payload: newAccount({ username: 'course' }),
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({
        message: 'Given entity does not respect Schema',
        code: 'duplicateKey',
        errors: { username: 'unique' },
      })
      expect(await stored('course')).toBeNull()
    })

    it('answers another failure of the write with a 500', async () => {
      vi.spyOn(app().collections.userAccounts, 'insertOne').mockRejectedValueOnce(new Error('disk full'))
      const response = await admin({ method: 'POST', url: '/api/accounts', payload: newAccount({ username: 'panne' }) })
      expect(response.statusCode).toBe(500)
      expect(response.json()).toEqual({ message: 'Internal server error' })
      expect(await stored('panne')).toBeNull()
    })

    it('refuses a password shorter than MIN_PASSWORD_LENGTH, accepts one of that length', async () => {
      const post = (username: string, password: string) =>
        admin({
          method: 'POST',
          url: '/api/accounts',
          payload: newAccount({ username, password, confirmPassword: password }),
        })
      const short = await post('court', 'a'.repeat(MIN_PASSWORD_LENGTH - 1))
      expect(short.statusCode).toBe(400)
      expect(short.json()).toEqual({
        message: 'Given entity does not respect Schema',
        errors: { password: 'minLength' },
      })
      expect(await stored('court')).toBeNull()
      expect((await post('juste', 'a'.repeat(MIN_PASSWORD_LENGTH))).statusCode).toBe(200)
    })

    it('refuses an unconfirmed password', async () => {
      const response = await admin({
        method: 'POST',
        url: '/api/accounts',
        payload: newAccount({ username: 'autre', confirmPassword: 'other' }),
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({
        message: 'Given entity does not respect Schema',
        errors: { confirmPassword: 'isEqualToField' },
      })
    })

    it.each([
      { password: undefined, confirmPassword: undefined },
      { password: '' },
      { firstName: ' ' },
      { organismRole: null },
      { roles: 'usersManager' },
      { username: undefined },
    ])('refuses %o', async (fields) => {
      const response = await admin({
        method: 'POST',
        url: '/api/accounts',
        payload: newAccount({ username: 'invalide', ...fields }),
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ message: 'Given entity does not respect Schema' })
      expect(await stored('invalide')).toBeNull()
    })

    it('names a blank text required (frontend: errors.<field>)', async () => {
      const response = await admin({ method: 'POST', url: '/api/accounts', payload: newAccount({ username: ' ' }) })
      expect(response.json()).toEqual({
        message: 'Given entity does not respect Schema',
        errors: { username: 'required' },
      })
    })
  })

  describe('PUT /accounts/:id', () => {
    const put = (user: Inject, id: ObjectId, payload: Record<string, unknown>) =>
      user({ method: 'PUT', url: `/api/accounts/${id.toHexString()}`, payload })

    it('changes names, organism role and roles only; keeps the rest (username, hash, legacy fields)', async () => {
      const before = (await stored('coordo'))!
      const response = await put(admin, accounts.coordo._id, {
        ...newAccount({ username: 'renamed', password: undefined, confirmPassword: undefined }),
        id: accounts.coordo._id.toHexString(),
        isArchived: true,
        createdOn: '2000-01-01T00:00:00.000Z',
        email: 'changed@example.com',
      })
      expect(response.statusCode).toBe(200)
      const after = (await stored('coordo'))!
      expect(after).toEqual({
        ...before,
        firstName: 'Léa',
        lastName: 'Fortin',
        fullName: 'Léa Fortin',
        organismRole: 'STAG',
        roles: ['canInteractWithClient'],
        modifiedOn: expect.any(Date) as Date,
      })
      expect(after.modifiedOn.getTime()).toBeGreaterThan(before.modifiedOn.getTime())
      expect(response.json()).toEqual({
        id: accounts.coordo._id.toHexString(),
        username: 'coordo',
        firstName: 'Léa',
        lastName: 'Fortin',
        organismRole: 'STAG',
        roles: ['canInteractWithClient'],
        isArchived: false,
        email: 'coordo@example.com',
        createdOn: '2019-02-17T03:00:00.000Z',
        modifiedOn: after.modifiedOn.toISOString(),
      })
    })

    it('changes the password: bcrypt BCRYPT_COST and passwordChangedOn', async () => {
      const response = await put(admin, others[0]._id, {
        ...newAccount({ username: 'camille', password: 'nouveau-mdp', confirmPassword: 'nouveau-mdp' }),
      })
      expect(response.statusCode).toBe(200)
      expect(response.json()).not.toHaveProperty('passwordHash')
      expect(response.json()).not.toHaveProperty('passwordChangedOn')
      const doc = (await stored('camille'))!
      expect(getRounds(doc.passwordHash)).toBe(BCRYPT_COST)
      expect(await compare('nouveau-mdp', doc.passwordHash)).toBe(true)
      expect(doc.passwordChangedOn).toBeInstanceOf(Date)
    })

    it('an empty password changes nothing', async () => {
      const before = (await stored('elodie'))!
      const response = await put(admin, others[1]._id, newAccount({ password: '', confirmPassword: '' }))
      expect(response.statusCode).toBe(200)
      const after = (await stored('elodie'))!
      expect(after.passwordHash).toBe(before.passwordHash)
      expect(after.passwordChangedOn).toBeUndefined()
    })

    it('refuses an unconfirmed password', async () => {
      const response = await put(admin, others[1]._id, newAccount({ confirmPassword: 'autre' }))
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ errors: { confirmPassword: 'isEqualToField' } })
    })

    it('refuses a password shorter than MIN_PASSWORD_LENGTH, the stored one kept', async () => {
      const before = (await stored('elodie'))!
      const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1)
      const response = await put(admin, others[1]._id, newAccount({ password: short, confirmPassword: short }))
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({
        message: 'Given entity does not respect Schema',
        errors: { password: 'minLength' },
      })
      expect((await stored('elodie'))!.passwordHash).toBe(before.passwordHash)
    })

    it('keeps the session of a manager changing their own password', async () => {
      const manager = testAccount('gestionnaire', ['usersManager'])
      await app().collections.userAccounts.insertOne(manager)
      const session = await signIn(app(), 'gestionnaire')
      const response = await put(session, manager._id, {
        ...newAccount({
          username: 'gestionnaire',
          roles: ['usersManager'],
          password: 'neuf-neuf-neuf',
          confirmPassword: 'neuf-neuf-neuf',
        }),
      })
      expect(response.statusCode).toBe(200)
      expect(response.cookies.find(({ name }) => name === SESSION_COOKIE)?.value).toBeTruthy()
    })

    it("keeps the manager's own session when changing another account's password", async () => {
      const response = await put(admin, others[1]._id, {
        ...newAccount({ username: 'elodie', password: 'autre-neuf', confirmPassword: 'autre-neuf' }),
      })
      expect(response.statusCode).toBe(200)
      // No cookie: a reissued one would carry the edited account's identity.
      expect(response.cookies.find(({ name }) => name === SESSION_COOKIE)).toBeUndefined()
      expect((await admin({ method: 'GET', url: '/api/me' })).json()).toMatchObject({ user: { username: 'admin' } })
    })

    it('refuses to remove the manager’s own right to manage accounts', async () => {
      const response = await put(admin, accounts.admin._id, newAccount({ roles: ['formsManager'] }))
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({ message: 'You cannot remove your own right to manage accounts' })
      expect((await stored('admin'))!.roles).toContain('usersManager')
    })

    it('404 for an unknown account', async () => {
      const response = await put(admin, new ObjectId(), newAccount({ password: undefined }))
      expect(response.statusCode).toBe(404)
    })
  })

  describe('archive and restore', () => {
    const post = (path: string, payload: object) => admin({ method: 'POST', url: `/api/accounts/${path}`, payload })

    it('archives then restores (204)', async () => {
      const id = accounts.intervenant._id
      const archiving = await post('archive', [id.toHexString()])
      expect(archiving.statusCode).toBe(204)
      expect(archiving.body).toBe('')
      expect((await stored('intervenant'))!.isArchived).toBe(true)
      expect((await post('restore', [id.toHexString()])).statusCode).toBe(204)
      expect((await stored('intervenant'))!.isArchived).toBe(false)
    })

    it('refuses to archive the manager’s own account', async () => {
      const response = await post('archive', [accounts.saisie._id.toHexString(), accounts.admin._id.toHexString()])
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({ message: 'You cannot archive your own account' })
      expect((await stored('saisie'))!.isArchived).toBe(false)
    })

    it.each([[[]], [{}], [['nope']]])('refuses the batch %o', async (payload) => {
      expect((await post('archive', payload)).statusCode).toBe(400)
      expect((await post('restore', payload)).statusCode).toBe(400)
    })
  })
})
