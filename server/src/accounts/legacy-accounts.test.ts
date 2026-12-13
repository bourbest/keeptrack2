import { compare } from 'bcryptjs'
import { ObjectId } from 'mongodb'
import { beforeEach, describe, expect, it } from 'vitest'
import { BCRYPT_COST } from '../auth/passwords'
import { type Inject, signIn, TEST_PASSWORD } from '../testing/accounts'
import {
  LEGACY_FORMER_NAME,
  LEGACY_FORMER_NAME_NOTE_ID,
  LEGACY_NO_ROLE_ID,
  LEGACY_NO_ROLE_MEETING_ID,
  LEGACY_PASSWORD_HASH,
  LEGACY_RENAMED_ID,
} from '../testing/seed/legacy-accounts'
import { createSeed, loadSeed, type SeedDocuments } from '../testing/seed/seed'
import { setupTestApp } from '../testing/test-app'

// The seed's legacy accounts and authors (doc/plan/step-15.md, 15.6) through the routes: signed in with the old
// server's hash, listed, saved, and their documents' author as stored.

const NOW = new Date('2026-10-25T12:00:00.000Z')

describe('legacy accounts', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  let seed: SeedDocuments
  let admin: Inject

  beforeEach(async () => {
    seed ??= await createSeed(NOW)
    await loadSeed(app().collections, seed)
    admin = await signIn(app(), 'admin')
  })

  const stored = (id: string) => app().collections.userAccounts.findOne({ _id: new ObjectId(id) })
  const authenticate = (username: string, password: string) =>
    app().inject({ method: 'POST', url: '/api/authenticate', payload: { username, password } })

  describe('sign-in', () => {
    it('accepts the password of an old server hash ($2a$08$) and raises its cost, same password', async () => {
      expect((await stored(LEGACY_RENAMED_ID))!.passwordHash).toBe(LEGACY_PASSWORD_HASH)

      const response = await authenticate('gpelletier', TEST_PASSWORD)

      expect(response.statusCode).toBe(200)
      expect(response.json<{ user: object }>().user).toMatchObject({ id: LEGACY_RENAMED_ID, firstName: 'Gisèle' })
      const { passwordHash, passwordChangedOn } = (await stored(LEGACY_RENAMED_ID))!
      expect(passwordHash).toMatch(new RegExp(String.raw`^\$2b\$${BCRYPT_COST}\$`))
      expect(await compare(TEST_PASSWORD, passwordHash)).toBe(true)
      expect(passwordChangedOn).toBeUndefined()
      expect((await authenticate('gpelletier', TEST_PASSWORD)).statusCode).toBe(200)
    })

    it('refuses a wrong password against an old server hash', async () => {
      expect((await authenticate('gpelletier', 'ko')).statusCode).toBe(401)
    })

    it('signs in an account without organism role, its session readable', async () => {
      const rejean = await signIn(app(), 'rfortin')

      const me = await rejean({ method: 'GET', url: '/api/me' })

      expect(me.statusCode).toBe(200)
      expect(me.json<{ user: object }>().user).toMatchObject({ organismRole: null, email: '' })
    })

    it('replaces the old hash by a $2b$ one on a password change, readable by bcryptjs (the old server too)', async () => {
      const gisele = await signIn(app(), 'gpelletier')

      const response = await gisele({
        method: 'POST',
        url: '/api/my-account/change-password',
        payload: { oldPassword: TEST_PASSWORD, newPassword: 'nouveau-mdp', confirmPassword: 'nouveau-mdp' },
      })

      expect(response.statusCode).toBe(200)
      const { passwordHash } = (await stored(LEGACY_RENAMED_ID))!
      expect(passwordHash).toMatch(new RegExp(String.raw`^\$2b\$${BCRYPT_COST}\$`))
      expect(await compare('nouveau-mdp', passwordHash)).toBe(true)
      expect((await authenticate('gpelletier', 'nouveau-mdp')).statusCode).toBe(200)
      expect((await authenticate('gpelletier', TEST_PASSWORD)).statusCode).toBe(401)
    })
  })

  describe('accounts', () => {
    const get = async (id: string) => (await admin({ method: 'GET', url: `/api/accounts/${id}` })).json<object>()

    it('lists them as stored: email null or empty, organism role null, sorted and searched by the stored fullName', async () => {
      const list = async (query: Record<string, string>) => {
        const response = await admin({ method: 'GET', url: '/api/accounts', query })
        return response.json<{ entities: Record<string, unknown>[] }>().entities
      }

      const accounts = await list({ sortby: 'fullname' })

      expect(accounts.slice(-2)).toMatchObject([
        { id: LEGACY_RENAMED_ID, firstName: 'Gisèle', lastName: 'Côté', email: null },
        { id: LEGACY_NO_ROLE_ID, organismRole: null, email: '' },
      ])
      for (const account of accounts) expect(account).not.toHaveProperty('fullName')
      // As the old server: the search reads the stored fullName, the former name until the next save.
      expect((await list({ contains: 'Gisèle P' })).map(({ id }) => id)).toEqual([LEGACY_RENAMED_ID])
      expect(await list({ contains: 'Gisèle C' })).toEqual([])
    })

    it('saves the renamed account sent back as read: fullName from the names, email and hash untouched', async () => {
      const response = await admin({
        method: 'PUT',
        url: `/api/accounts/${LEGACY_RENAMED_ID}`,
        payload: await get(LEGACY_RENAMED_ID),
      })

      expect(response.statusCode).toBe(200)
      expect(await stored(LEGACY_RENAMED_ID)).toMatchObject({
        fullName: 'Gisèle Côté',
        email: null,
        passwordHash: LEGACY_PASSWORD_HASH,
      })
    })

    it('refuses the account without organism role until one is chosen (required, as the old server)', async () => {
      const account = await get(LEGACY_NO_ROLE_ID)
      const put = (payload: object) => admin({ method: 'PUT', url: `/api/accounts/${LEGACY_NO_ROLE_ID}`, payload })

      const refused = await put(account)
      const saved = await put({ ...account, organismRole: 'BENEV' })

      expect(refused.statusCode).toBe(400)
      expect(refused.json<{ errors: object }>().errors).toHaveProperty('organismRole')
      expect(saved.statusCode).toBe(200)
      expect(await stored(LEGACY_NO_ROLE_ID)).toMatchObject({
        organismRole: 'BENEV',
        email: '',
        passwordHash: LEGACY_PASSWORD_HASH,
      })
    })
  })

  describe('authors', () => {
    const getDocument = async (id: string) =>
      (await admin({ method: 'GET', url: `/api/client-documents/${id}` })).json<Record<string, unknown>>()

    it('sends the stored author: the former name, a null role', async () => {
      expect(await getDocument(LEGACY_FORMER_NAME_NOTE_ID)).toMatchObject({
        ownerId: LEGACY_RENAMED_ID,
        authorName: LEGACY_FORMER_NAME,
        authorRole: 'INTER',
      })
      expect(await getDocument(LEGACY_NO_ROLE_MEETING_ID)).toMatchObject({
        ownerId: LEGACY_NO_ROLE_ID,
        authorName: 'Réjean Fortin',
        authorRole: null,
      })
    })

    it('keeps the stored author when the document is saved again', async () => {
      const document = await getDocument(LEGACY_NO_ROLE_MEETING_ID)

      const response = await admin({
        method: 'PUT',
        url: `/api/client-documents/${LEGACY_NO_ROLE_MEETING_ID}`,
        payload: document,
      })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({ authorName: 'Réjean Fortin', authorRole: null })
    })

    it('writes a null role for a document created by the account without organism role', async () => {
      const rejean = await signIn(app(), 'rfortin')
      const note = await getDocument(LEGACY_NO_ROLE_MEETING_ID)

      const response = await rejean({
        method: 'POST',
        url: '/api/client-documents',
        payload: { ...note, id: undefined, createdOn: undefined },
      })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({ authorName: 'Réjean Fortin', authorRole: null })
    })
  })
})
