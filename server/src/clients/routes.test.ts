import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ObjectId } from 'mongodb'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { ClientFeedSubscriptionDoc, NotificationDoc } from '../db/collections'
import { type Inject, signIn, testAccounts } from '../testing/accounts'
import { T0, testClient, testClientForm } from '../testing/clients'
import { testMeetingForm } from '../testing/documents'
import { setupTestApp } from '../testing/test-app'

const uploadRoot = mkdtempSync(path.join(tmpdir(), 'kt-clients-'))

const subscription = (userId: ObjectId, clientId: ObjectId): ClientFeedSubscriptionDoc => ({
  _id: new ObjectId(),
  clientId,
  userId,
  fromDate: T0,
  isArchived: false,
  createdOn: T0,
  modifiedOn: T0,
})

const notification = (userId: ObjectId, clientId: ObjectId, targetId = new ObjectId()): NotificationDoc => ({
  _id: new ObjectId(),
  type: 'CLIENT_DOCUMENT_CREATED',
  clientId,
  formId: new ObjectId(),
  userId,
  targetId,
  isRead: false,
  isArchived: false,
  createdOn: T0,
  modifiedOn: T0,
})

/** A client file as the frontend sends it (fictitious). */
const clientBody = (fields: Record<string, unknown> = {}) => ({
  firstName: 'Camille',
  lastName: 'Tremblay',
  birthDate: '1990-04-12',
  notes: '<p onclick="steal()">Suivi <strong>régulier</strong></p><script>steal()</script>',
  clientTypeId: '2',
  acceptPublipostage: false,
  mainPhoneNumber: { value: '514 555-0101', messageOption: '' },
  legacyField: { kept: true },
  isArchived: false,
  acceptPublipostageModifiedOn: null,
  ...fields,
})

describe('client files', () => {
  const app = setupTestApp({ signInRateLimit: 0, uploadRoot })
  const accounts = testAccounts()
  const blocked = testClient('Bloqué', 'Pour-Intervenant')
  const camille = testClient('Camille', 'Tremblay', { clientTypeId: '2' })
  const leo = testClient('Léo', 'Gagnon')
  const zoe = testClient('Zoé', 'Roy', { isArchived: true })
  let admin: Inject
  let intervenant: Inject
  let saisie: Inject
  let coordo: Inject

  const stored = (id: ObjectId) => app().collections.clientFiles.findOne({ _id: id })

  beforeAll(async () => {
    const { userAccounts, clientFiles, formTemplates, blockedFiles } = app().collections
    await userAccounts.insertMany(Object.values(accounts))
    // Another template first: the client form is read by its id, not as the first one.
    await formTemplates.insertMany([testMeetingForm(), testClientForm()])
    await clientFiles.insertMany([blocked, camille, leo, zoe])
    await blockedFiles.insertOne({
      _id: new ObjectId(),
      userId: accounts.intervenant._id,
      clientId: blocked._id,
      createdOn: T0,
      modifiedOn: T0,
    })
    ;[admin, intervenant, saisie, coordo] = await Promise.all(
      ['admin', 'intervenant', 'saisie', 'coordo'].map((username) => signIn(app(), username)),
    )
  })

  afterAll(() => {
    rmSync(uploadRoot, { recursive: true, force: true })
  })

  describe('GET /client-files', () => {
    it('lists the active ones with their type label, never fullName', async () => {
      const response = await admin({ method: 'GET', url: '/api/client-files?sortby=fullname' })
      expect(response.statusCode).toBe(200)
      const page = response.json<{ totalCount: number; entities: Record<string, unknown>[] }>()
      expect(page.entities.map(({ firstName }) => firstName)).toEqual(['Bloqué', 'Camille', 'Léo'])
      expect(page.totalCount).toBe(3)
      expect(page.entities[1]).toEqual({
        id: camille._id.toHexString(),
        firstName: 'Camille',
        lastName: 'Tremblay',
        isArchived: false,
        clientTypeId: '2',
        clientType: 'Enfant',
        birthDate: '1990-04-12T00:00:00.000Z',
        acceptPublipostage: false,
        acceptPublipostageModifiedOn: null,
        createdOn: T0.toISOString(),
        modifiedOn: T0.toISOString(),
      })
    })

    it('pages, sorts, filters archived ones', async () => {
      const response = await admin({
        method: 'GET',
        url: '/api/client-files?sortby=fullname&sortdirection=desc&limit=1&page=2',
      })
      expect(response.json()).toMatchObject({ totalCount: 3, entities: [{ firstName: 'Camille' }] })
      const archived = await admin({ method: 'GET', url: '/api/client-files?isArchived=true' })
      expect(archived.json()).toMatchObject({ totalCount: 1, entities: [{ firstName: 'Zoé' }] })
    })

    it('searches the start of the full name, case and accents ignored', async () => {
      const response = await admin({ method: 'GET', url: '/api/client-files?contains=%20leo%20g' })
      expect(response.json()).toMatchObject({ totalCount: 1, entities: [{ firstName: 'Léo' }] })
    })

    it('leaves out the files blocked for the user', async () => {
      const response = await intervenant({ method: 'GET', url: '/api/client-files' })
      expect(response.json<{ entities: { id: string }[] }>().entities.map(({ id }) => id)).not.toContain(
        blocked._id.toHexString(),
      )
    })

    it('the whole list needs clientFiles.access, a search is open to every account', async () => {
      for (const user of [saisie, coordo]) {
        expect((await user({ method: 'GET', url: '/api/client-files' })).statusCode).toBe(403)
        expect((await user({ method: 'GET', url: '/api/client-files?contains=%20' })).statusCode).toBe(403)
        const search = await user({ method: 'GET', url: '/api/client-files?contains=cam' })
        expect(search.statusCode).toBe(200)
        expect(search.json()).toMatchObject({
          totalCount: 1,
          entities: [{ firstName: 'Camille', clientType: 'Enfant' }],
        })
      }
    })

    it.each(['isArchived=yes', 'sortby=lastName'])('refuses %s', async (query) => {
      expect((await admin({ method: 'GET', url: `/api/client-files?${query}` })).statusCode).toBe(400)
    })
  })

  describe('GET /client-files/:id', () => {
    it('answers the client file without its type label', async () => {
      const response = await admin({ method: 'GET', url: `/api/client-files/${leo._id.toHexString()}` })
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({ id: leo._id.toHexString(), firstName: 'Léo' })
      expect(response.json()).not.toHaveProperty('clientType')
      expect(response.json()).not.toHaveProperty('fullName')
    })

    it('403 without clientFiles.access or on a blocked file, 404 unknown or malformed', async () => {
      expect((await saisie({ method: 'GET', url: `/api/client-files/${leo._id.toHexString()}` })).statusCode).toBe(403)
      const forbidden = await intervenant({ method: 'GET', url: `/api/client-files/${blocked._id.toHexString()}` })
      expect(forbidden.statusCode).toBe(403)
      expect(forbidden.json()).toEqual({ message: 'access forbidden' })
      expect(
        (await admin({ method: 'GET', url: `/api/client-files/${new ObjectId().toHexString()}` })).statusCode,
      ).toBe(404)
      expect((await admin({ method: 'GET', url: '/api/client-files/nope' })).statusCode).toBe(404)
    })
  })

  describe('POST /client-files', () => {
    it('validates against the client form and stores the old types', async () => {
      const response = await admin({
        method: 'POST',
        url: '/api/client-files',
        payload: clientBody({
          id: new ObjectId().toHexString(),
          isArchived: true,
          createdOn: '2001-01-01T00:00:00.000Z',
          clientType: 'Enfant',
          fullName: 'x',
          acceptPublipostage: true,
        }),
      })
      expect(response.statusCode).toBe(200)
      const body = response.json<Record<string, string>>()
      const doc = await stored(new ObjectId(body.id))
      expect(doc).toEqual({
        _id: new ObjectId(body.id),
        firstName: 'Camille',
        lastName: 'Tremblay',
        fullName: 'Camille Tremblay',
        birthDate: new Date('1990-04-12T00:00:00.000Z'),
        notes: '<p>Suivi <strong>régulier</strong></p>',
        clientTypeId: '2',
        acceptPublipostage: true,
        acceptPublipostageModifiedOn: expect.any(Date) as Date,
        mainPhoneNumber: { value: '514 555-0101', messageOption: '' },
        legacyField: { kept: true },
        isArchived: false,
        createdOn: expect.any(Date) as Date,
        modifiedOn: expect.any(Date) as Date,
      })
      expect(doc!.createdOn).toEqual(doc!.modifiedOn)
      expect(doc!.acceptPublipostageModifiedOn).toEqual(doc!.createdOn)
      expect(body).toMatchObject({ firstName: 'Camille', birthDate: '1990-04-12T00:00:00.000Z', isArchived: false })
      expect(body).not.toHaveProperty('fullName')
    })

    it('acceptPublipostageModifiedOn is null without consent', async () => {
      const response = await admin({ method: 'POST', url: '/api/client-files', payload: clientBody() })
      expect((await stored(new ObjectId(response.json<{ id: string }>().id)))?.acceptPublipostageModifiedOn).toBeNull()
    })

    it('refuses invalid values (400 by field)', async () => {
      const response = await admin({
        method: 'POST',
        url: '/api/client-files',
        payload: clientBody({ firstName: ' ', clientTypeId: '9', birthDate: 'never' }),
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({
        message: 'Document does not respect Form Schema',
        errors: { firstName: 'required', clientTypeId: 'oneOf', birthDate: 'isOfTypeDate' },
      })
      const missing = await admin({ method: 'POST', url: '/api/client-files', payload: { lastName: 'Roy' } })
      expect(missing.statusCode).toBe(400)
      expect(missing.json()).toEqual({
        message: 'Document does not respect Form Schema',
        errors: { firstName: 'required', clientTypeId: 'required' },
      })
    })

    it('needs both names (fullName) even when the form does not require them', async () => {
      const { formTemplates } = app().collections
      await formTemplates.updateOne({ 'fields.id': 'firstName' }, { $set: { 'fields.$.required': false } })
      try {
        const response = await admin({
          method: 'POST',
          url: '/api/client-files',
          payload: clientBody({ firstName: null }),
        })
        expect(response.statusCode).toBe(400)
        expect(response.json()).toEqual({
          message: 'Document does not respect Form Schema',
          errors: { firstName: 'required' },
        })
      } finally {
        await formTemplates.updateOne({ 'fields.id': 'firstName' }, { $set: { 'fields.$.required': true } })
      }
    })

    it('refuses a field name Mongo would read as an operator or a path', async () => {
      const response = await admin({ method: 'POST', url: '/api/client-files', payload: clientBody({ 'a.b': 1 }) })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ errors: { 'a.b': 'invalidKey' } })
    })

    it('400 on a body that is not an object', async () => {
      const response = await admin({ method: 'POST', url: '/api/client-files', payload: [clientBody()] })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ message: 'Given entity does not respect Schema' })
    })

    it('needs clientFiles.access', async () => {
      expect((await saisie({ method: 'POST', url: '/api/client-files', payload: clientBody() })).statusCode).toBe(403)
    })
  })

  describe('PUT /client-files/:id', () => {
    it('sets the body fields only; createdOn and isArchived stay', async () => {
      const client = testClient('Maya', 'Côté', {
        stored: 'kept',
        acceptPublipostage: true,
        acceptPublipostageModifiedOn: T0,
      })
      await app().collections.clientFiles.insertOne(client)
      const response = await admin({
        method: 'PUT',
        url: `/api/client-files/${client._id.toHexString()}`,
        payload: clientBody({
          firstName: 'Maya',
          lastName: 'Bélanger',
          acceptPublipostage: true,
          isArchived: true,
          createdOn: '2001-01-01T00:00:00.000Z',
          acceptPublipostageModifiedOn: '2001-01-01T00:00:00.000Z',
        }),
      })
      expect(response.statusCode).toBe(200)
      const doc = await stored(client._id)
      expect(doc).toMatchObject({
        firstName: 'Maya',
        lastName: 'Bélanger',
        fullName: 'Maya Bélanger',
        stored: 'kept',
        isArchived: false,
        createdOn: T0,
        acceptPublipostageModifiedOn: T0,
        birthDate: new Date('1990-04-12T00:00:00.000Z'),
        notes: '<p>Suivi <strong>régulier</strong></p>',
      })
      expect(doc!.modifiedOn.getTime()).toBeGreaterThan(T0.getTime())
      expect(response.json()).toMatchObject({ lastName: 'Bélanger', stored: 'kept', createdOn: T0.toISOString() })
    })

    it('ignores the server-set fields of the body: id, _id, modifiedOn, fullName', async () => {
      const client = testClient('Éva', 'Pelletier')
      await app().collections.clientFiles.insertOne(client)
      const other = new ObjectId().toHexString()
      const response = await admin({
        method: 'PUT',
        url: `/api/client-files/${client._id.toHexString()}`,
        payload: clientBody({
          firstName: 'Éva',
          lastName: 'Pelletier',
          id: other,
          _id: other,
          modifiedOn: '2000-01-01T00:00:00.000Z',
          fullName: 'Autre Nom',
        }),
      })
      expect(response.statusCode).toBe(200)
      const doc = await stored(client._id)
      expect(doc).toMatchObject({ _id: client._id, fullName: 'Éva Pelletier' })
      expect(doc!.modifiedOn.getTime()).toBeGreaterThan(T0.getTime())
      expect(await stored(new ObjectId(other))).toBeNull()
      expect(response.json()).toMatchObject({ id: client._id.toHexString() })
    })

    it('acceptPublipostageModifiedOn follows a change of consent', async () => {
      const client = testClient('Noah', 'Lavoie')
      await app().collections.clientFiles.insertOne(client)
      await admin({
        method: 'PUT',
        url: `/api/client-files/${client._id.toHexString()}`,
        payload: clientBody({ firstName: 'Noah', lastName: 'Lavoie', acceptPublipostage: true }),
      })
      const doc = await stored(client._id)
      expect(doc!.acceptPublipostageModifiedOn).toEqual(doc!.modifiedOn)
    })

    it('acceptPublipostageModifiedOn stays when the consent does not change', async () => {
      const client = testClient('Mia', 'Caron', { acceptPublipostage: true, acceptPublipostageModifiedOn: T0 })
      await app().collections.clientFiles.insertOne(client)
      await admin({
        method: 'PUT',
        url: `/api/client-files/${client._id.toHexString()}`,
        payload: clientBody({ firstName: 'Mia', lastName: 'Caron', acceptPublipostage: true }),
      })
      expect((await stored(client._id))!.acceptPublipostageModifiedOn).toEqual(T0)
    })

    it('404 when the client file disappears during the update', async () => {
      const client = testClient('Eli', 'Roy')
      await app().collections.clientFiles.insertOne(client)
      vi.spyOn(app().collections.clientFiles, 'findOneAndUpdate').mockResolvedValueOnce(null)
      const response = await admin({
        method: 'PUT',
        url: `/api/client-files/${client._id.toHexString()}`,
        payload: clientBody({ firstName: 'Eli', lastName: 'Roy' }),
      })
      expect(response.statusCode).toBe(404)
    })

    it('403 without the right or on a blocked file, 404 unknown', async () => {
      const url = (id: ObjectId) => `/api/client-files/${id.toHexString()}`
      expect((await saisie({ method: 'PUT', url: url(leo._id), payload: clientBody() })).statusCode).toBe(403)
      expect((await intervenant({ method: 'PUT', url: url(blocked._id), payload: clientBody() })).statusCode).toBe(403)
      expect((await admin({ method: 'PUT', url: url(new ObjectId()), payload: clientBody() })).statusCode).toBe(404)
    })
  })

  describe('archive and restore', () => {
    it('archives (subscriptions and their notifications go) and restores, blocked ids ignored', async () => {
      const client = testClient('Éva', 'Pelletier')
      const { clientFiles, clientFeedSubscriptions, notifications } = app().collections
      await clientFiles.insertOne(client)
      await clientFeedSubscriptions.insertMany([
        subscription(accounts.admin._id, client._id),
        subscription(accounts.admin._id, leo._id),
      ])
      await notifications.insertMany([
        notification(accounts.admin._id, client._id),
        notification(accounts.admin._id, leo._id),
      ])
      const ids = [client._id.toHexString(), blocked._id.toHexString()]
      const archive = await intervenant({ method: 'POST', url: '/api/client-files/archive', payload: ids })
      expect(archive.statusCode).toBe(204)
      expect((await stored(client._id))?.isArchived).toBe(true)
      expect((await stored(blocked._id))?.isArchived).toBe(false)
      expect(await clientFeedSubscriptions.countDocuments({ clientId: client._id })).toBe(0)
      expect(await notifications.countDocuments({ clientId: client._id })).toBe(0)
      // Another client file's followers keep following it.
      expect(await clientFeedSubscriptions.countDocuments({ clientId: leo._id })).toBe(1)
      expect(await notifications.countDocuments({ clientId: leo._id })).toBe(1)
      const restore = await intervenant({ method: 'POST', url: '/api/client-files/restore', payload: ids })
      expect(restore.statusCode).toBe(204)
      expect((await stored(client._id))?.isArchived).toBe(false)
    })

    it.each(['archive', 'restore'])('%s: 403 without the right, 400 without ids', async (action) => {
      const url = `/api/client-files/${action}`
      expect((await saisie({ method: 'POST', url, payload: [leo._id.toHexString()] })).statusCode).toBe(403)
      expect((await admin({ method: 'POST', url, payload: [] })).statusCode).toBe(400)
    })
  })

  describe('GET /my-clients', () => {
    it("the user's followed client files with their type label, blocked ones left out; every account", async () => {
      const { clientFeedSubscriptions } = app().collections
      await clientFeedSubscriptions.insertMany([
        subscription(accounts.saisie._id, camille._id),
        subscription(accounts.intervenant._id, camille._id),
        subscription(accounts.intervenant._id, blocked._id),
        subscription(accounts.intervenant._id, new ObjectId()),
      ])
      const mine = await saisie({ method: 'GET', url: '/api/my-clients' })
      expect(mine.statusCode).toBe(200)
      expect(mine.json()).toEqual([expect.objectContaining({ id: camille._id.toHexString(), clientType: 'Enfant' })])
      const theirs = await intervenant({ method: 'GET', url: '/api/my-clients' })
      expect(theirs.json<{ id: string }[]>().map(({ id }) => id)).toEqual([camille._id.toHexString()])
      expect((await coordo({ method: 'GET', url: '/api/my-clients' })).json()).toEqual([])
    })
  })
})

describe('client files with a malformed client form', () => {
  const app = setupTestApp({ signInRateLimit: 0, uploadRoot })
  const accounts = testAccounts()
  const ado = testClient('Ariane', 'Fortin', { clientTypeId: '3' })
  const unlabeled = testClient('Louis', 'Martel', { clientTypeId: '1' })

  it('labels the types that have a French label, whatever the other choices hold', async () => {
    const form = testClientForm()
    // Choices the old app left: no labels, English only, labels null.
    form.fields = form.fields.map((field) =>
      field.id === 'clientTypeId'
        ? {
            ...field,
            choices: [
              { id: '1' },
              { id: '2', labels: { en: 'Child' } },
              { id: '3', labels: { fr: 'Ado', en: 'Teen' } },
              { id: 4, labels: null },
            ],
          }
        : field,
    )
    await app().collections.userAccounts.insertMany(Object.values(accounts))
    await app().collections.formTemplates.insertOne(form)
    await app().collections.clientFiles.insertMany([ado, unlabeled])
    const admin = await signIn(app(), 'admin')

    const response = await admin({ method: 'GET', url: '/api/client-files?sortby=fullname' })

    expect(response.statusCode).toBe(200)
    const { entities } = response.json<{ entities: { firstName: string; clientType?: string }[] }>()
    expect(entities.map(({ firstName, clientType }) => [firstName, clientType])).toEqual([
      ['Ariane', 'Ado'],
      ['Louis', undefined],
    ])
  })
})

describe('client files without the client form', () => {
  const app = setupTestApp({ signInRateLimit: 0, uploadRoot })
  const accounts = testAccounts()

  it('500 System Client Form Template not found', async () => {
    await app().collections.userAccounts.insertMany(Object.values(accounts))
    // Another template: the client form is looked up by its id.
    await app().collections.formTemplates.insertOne(testMeetingForm())
    const admin = await signIn(app(), 'admin')

    const response = await admin({ method: 'POST', url: '/api/client-files', payload: clientBody() })

    expect(response.statusCode).toBe(500)
    expect(response.json()).toMatchObject({ message: 'System Client Form Template not found' })
  })
})
