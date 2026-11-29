import { ObjectId } from 'mongodb'
import type { FindCursor } from 'mongodb'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { ClientDocumentDoc, ClientFileDoc, ClientFeedSubscriptionDoc, NotificationDoc } from '../db/collections'
import { type Inject, signIn, testAccounts } from '../testing/accounts'
import { T0, testClient } from '../testing/clients'
import { testDocument, testMeetingForm, testNoteForm, testRegistrationForm } from '../testing/documents'
import { setupTestApp } from '../testing/test-app'

const subscription = (userId: ObjectId, clientId: ObjectId): ClientFeedSubscriptionDoc => ({
  _id: new ObjectId(),
  clientId,
  userId,
  fromDate: T0,
  isArchived: false,
  createdOn: T0,
  modifiedOn: T0,
})

const notification = (userId: ObjectId, clientId: ObjectId, targetId: ObjectId): NotificationDoc => ({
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

const hex = (id: ObjectId) => id.toHexString()

const idsOf = (body: { entities: { id?: unknown }[] } | { id?: unknown }[]) =>
  ('entities' in body ? body.entities : body).map(({ id }) => String(id)).toSorted()

const sorted = (ids: ObjectId[]) => ids.map(hex).toSorted()

describe('client documents', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  const accounts = testAccounts()
  const { admin: adminAccount, intervenant: intervenantAccount, saisie: saisieAccount } = accounts
  const note = testNoteForm()
  const meeting = testMeetingForm()
  const registration = testRegistrationForm()
  const camille = testClient('Camille', 'Tremblay')
  const leo = testClient('Léo', 'Gagnon')
  const blocked = testClient('Bloqué', 'Pour-Intervenant')
  const docs = {
    adminMeeting: testDocument(meeting, adminAccount._id, camille._id, {
      documentDate: new Date('2024-03-01T00:00:00.000Z'),
    }),
    saisieMeeting: testDocument(meeting, saisieAccount._id, camille._id, { status: 'DRAFT' }),
    adminNote: testDocument(note, adminAccount._id, camille._id, {
      values: { c2: '<p>Note</p>' },
      documentDate: new Date('2024-05-01T00:00:00.000Z'),
    }),
    adminNoteDraft: testDocument(note, adminAccount._id, camille._id, { status: 'DRAFT', values: { c2: '<p>Nb</p>' } }),
    archived: testDocument(meeting, adminAccount._id, camille._id, { isArchived: true }),
    onBlocked: testDocument(meeting, adminAccount._id, blocked._id),
    // A `NO_LINK` template: `clientId` stored as a string.
    leoRegistration: testDocument(registration, adminAccount._id, hex(leo._id)),
    withoutClient: testDocument(registration, saisieAccount._id, null),
    intervenantDraft: testDocument(meeting, intervenantAccount._id, camille._id, { status: 'DRAFT' }),
    intervenantStringDraft: testDocument(registration, intervenantAccount._id, hex(leo._id), { status: 'DRAFT' }),
    intervenantNoClientDraft: testDocument(registration, intervenantAccount._id, null, { status: 'DRAFT' }),
    intervenantBlockedDraft: testDocument(meeting, intervenantAccount._id, blocked._id, { status: 'DRAFT' }),
    intervenantArchivedDraft: testDocument(meeting, intervenantAccount._id, camille._id, {
      status: 'DRAFT',
      isArchived: true,
    }),
  }
  let admin: Inject
  let intervenant: Inject
  let saisie: Inject
  let coordo: Inject

  const stored = (id: ObjectId) => app().collections.clientDocuments.findOne({ _id: id })

  /** A fresh document, stored for a test that changes it. */
  const insert = async (document: ClientDocumentDoc) => {
    await app().collections.clientDocuments.insertOne(document)
    return document
  }

  beforeAll(async () => {
    const { userAccounts, clientFiles, formTemplates, clientDocuments, blockedFiles } = app().collections
    await userAccounts.insertMany(Object.values(accounts))
    await formTemplates.insertMany([note, meeting, registration])
    await clientFiles.insertMany([camille, leo, blocked])
    await clientDocuments.insertMany(Object.values(docs))
    await blockedFiles.insertOne({
      _id: new ObjectId(),
      userId: intervenantAccount._id,
      clientId: blocked._id,
      createdOn: T0,
      modifiedOn: T0,
    })
    ;[admin, intervenant, saisie, coordo] = await Promise.all(
      ['admin', 'intervenant', 'saisie', 'coordo'].map((username) => signIn(app(), username)),
    )
  })

  describe('GET /client-documents', () => {
    const list = (inject: Inject, query = '') => inject({ method: 'GET', url: `/api/client-documents${query}` })

    it("a client file's active documents, both stored forms of clientId", async () => {
      const response = await list(admin, `?clientId=${hex(camille._id)}`)
      expect(response.statusCode).toBe(200)
      const body = response.json<{ totalCount: number; entities: Record<string, unknown>[] }>()
      expect(idsOf(body)).toEqual(
        sorted(
          [
            docs.adminMeeting,
            docs.saisieMeeting,
            docs.adminNote,
            docs.adminNoteDraft,
            docs.intervenantDraft,
            docs.intervenantBlockedDraft,
          ]
            .filter(({ clientId }) => clientId === camille._id)
            .map(({ _id }) => _id),
        ),
      )
      expect(body.totalCount).toBe(body.entities.length)
      expect(body.entities.find(({ id }) => id === hex(docs.adminMeeting._id))).toEqual({
        id: hex(docs.adminMeeting._id),
        formId: hex(meeting._id),
        clientId: hex(camille._id),
        status: 'COMPLETE',
        documentDate: '2024-03-01T00:00:00.000Z',
        values: { c2: 'Suivi' },
        isArchived: false,
        ownerId: hex(adminAccount._id),
        authorName: 'Prénom Auteur',
        authorRole: 'INTER',
        createdOn: T0.toISOString(),
        modifiedOn: T0.toISOString(),
      })
      const leoDocs = await list(admin, `?clientId=${hex(leo._id)}`)
      expect(idsOf(leoDocs.json())).toEqual(sorted([docs.leoRegistration._id, docs.intervenantStringDraft._id]))
    })

    it('without clientFiles.readContent: the user’s own only, whatever ownerId asks (the old server answered 500)', async () => {
      const response = await list(saisie, `?ownerId=${hex(adminAccount._id)}`)
      expect(response.statusCode).toBe(200)
      expect(idsOf(response.json())).toEqual(sorted([docs.saisieMeeting._id, docs.withoutClient._id]))
      expect(idsOf((await list(coordo)).json())).toEqual([])
    })

    it('leaves out the documents of a blocked client file; 403 when asked for it', async () => {
      const ids = idsOf((await list(intervenant)).json())
      expect(ids).not.toContain(hex(docs.onBlocked._id))
      expect(ids).not.toContain(hex(docs.intervenantBlockedDraft._id))
      expect(ids).toContain(hex(docs.adminMeeting._id))
      const response = await list(intervenant, `?clientId=${hex(blocked._id)}`)
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({ message: 'access forbidden' })
    })

    it('filters: isArchived, status, ownerId; sorts by documentDate or createdOn; pages', async () => {
      expect(idsOf((await list(admin, '?isArchived=true')).json())).toEqual(
        sorted([docs.archived._id, docs.intervenantArchivedDraft._id]),
      )
      const drafts = idsOf((await list(admin, `?status=DRAFT&ownerId=${hex(adminAccount._id)}`)).json())
      expect(drafts).toEqual([hex(docs.adminNoteDraft._id)])
      const byDate = await list(admin, `?clientId=${hex(camille._id)}&sortby=documentDate&sortdirection=desc&limit=2`)
      const page = byDate.json<{ totalCount: number; entities: { id: string }[] }>()
      expect(page.entities.map(({ id }) => id)).toEqual([hex(docs.adminNote._id), expect.any(String) as string])
      expect(page.totalCount).toBeGreaterThan(2)
      const complete = await list(admin, `?status=COMPLETE&clientId=${hex(camille._id)}`)
      expect(idsOf(complete.json())).toEqual(sorted([docs.adminMeeting._id, docs.adminNote._id]))
      expect((await list(admin, '?sortby=createdOn')).statusCode).toBe(200)
    })

    it('filters on the legacy intervenantId', async () => {
      const intervenantId = new ObjectId()
      const legacy = await insert({
        ...testDocument(meeting, adminAccount._id, camille._id),
        intervenantId,
      })
      expect(idsOf((await list(admin, `?intervenantId=${hex(intervenantId)}`)).json())).toEqual([hex(legacy._id)])
      expect(idsOf((await list(admin, `?intervenantId=${hex(new ObjectId())}`)).json())).toEqual([])
      await app().collections.clientDocuments.deleteOne({ _id: legacy._id })
    })

    it('400 on an invalid filter or sort', async () => {
      for (const query of ['?clientId=nope', '?status=OTHER', '?isArchived=maybe']) {
        const response = await list(admin, query)
        expect(response.statusCode).toBe(400)
        expect(response.json()).toMatchObject({ message: 'Invalid filters parameters' })
      }
      expect((await list(admin, '?sortby=name')).json()).toEqual({ message: 'Invalid pagination parameters' })
    })
  })

  describe('GET /client-documents/:id', () => {
    const get = (inject: Inject, id: ObjectId | string) =>
      inject({ method: 'GET', url: `/api/client-documents/${typeof id === 'string' ? id : hex(id)}` })

    it('the document as stored', async () => {
      const response = await get(admin, docs.leoRegistration._id)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({ id: hex(docs.leoRegistration._id), clientId: hex(leo._id) })
    })

    it('with clientFiles.readContent: anyone’s', async () => {
      const response = await get(intervenant, docs.adminMeeting._id)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({ id: hex(docs.adminMeeting._id), ownerId: hex(adminAccount._id) })
    })

    it('without clientFiles.readContent: the user’s own only', async () => {
      expect((await get(saisie, docs.saisieMeeting._id)).statusCode).toBe(200)
      const response = await get(saisie, docs.adminMeeting._id)
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({ message: 'Access denied' })
    })

    it('403 on a blocked client file, even for its author', async () => {
      const response = await get(intervenant, docs.intervenantBlockedDraft._id)
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({ message: 'access forbidden' })
    })

    it('404 on an unknown or malformed id', async () => {
      expect((await get(admin, new ObjectId())).statusCode).toBe(404)
      expect((await get(admin, 'nope')).statusCode).toBe(404)
    })
  })

  /** A document as the frontend sends it (fictitious values). */
  const body = (fields: Record<string, unknown> = {}) => ({
    formId: hex(meeting._id),
    clientId: hex(camille._id),
    status: 'COMPLETE',
    documentDate: '2024-06-03T00:00:00.000Z',
    values: {
      c2: 'Retour au travail',
      c3: '2024-06-02',
      c4: '<p onclick="steal()">Suivi <strong>régulier</strong></p><script>steal()</script>',
      c5: ['2'],
      legacy: 'kept',
    },
    isArchived: false,
    legacyField: { kept: true },
    ...fields,
  })

  describe('POST /client-documents', () => {
    const post = (inject: Inject, payload: object) => inject({ method: 'POST', url: '/api/client-documents', payload })

    it('creates it with the old stored types; the author and timestamps by the server', async () => {
      const response = await post(
        intervenant,
        body({
          ownerId: hex(adminAccount._id),
          authorName: 'Usurpateur',
          authorRole: 'DIREC',
          createdOn: '2001-01-01T00:00:00.000Z',
          isArchived: true,
        }),
      )
      expect(response.statusCode).toBe(200)
      const id = new ObjectId(response.json<{ id: string }>().id)
      const document = await stored(id)
      expect(document).toEqual({
        _id: id,
        formId: meeting._id,
        clientId: camille._id,
        status: 'COMPLETE',
        documentDate: new Date('2024-06-03T00:00:00.000Z'),
        values: {
          c2: 'Retour au travail',
          c3: new Date('2024-06-02T00:00:00.000Z'),
          c4: '<p>Suivi <strong>régulier</strong></p>',
          c5: ['2'],
          legacy: 'kept',
        },
        legacyField: { kept: true },
        isArchived: false,
        ownerId: intervenantAccount._id,
        authorName: 'Prénom intervenant',
        authorRole: 'INTER',
        createdOn: expect.any(Date) as Date,
        modifiedOn: expect.any(Date) as Date,
      })
      expect(document!.createdOn.getTime()).toBeGreaterThan(Date.now() - 60_000)
      expect(response.json()).toEqual({
        ...body(),
        id: hex(id),
        values: { ...body().values, c3: '2024-06-02T00:00:00.000Z', c4: '<p>Suivi <strong>régulier</strong></p>' },
        ownerId: hex(intervenantAccount._id),
        authorName: 'Prénom intervenant',
        authorRole: 'INTER',
        createdOn: document!.createdOn.toISOString(),
        modifiedOn: document!.modifiedOn.toISOString(),
      })
    })

    it('a documentDate as a timestamp is read as a date', async () => {
      const response = await post(admin, body({ documentDate: Date.UTC(2024, 5, 3) }))
      expect(response.statusCode).toBe(200)
      expect((await stored(new ObjectId(response.json<{ id: string }>().id)))!.documentDate).toEqual(
        new Date('2024-06-03T00:00:00.000Z'),
      )
    })

    it('never takes the id from the body', async () => {
      const other = new ObjectId()
      const response = await post(admin, body({ id: hex(other), _id: hex(other) }))
      expect(response.statusCode).toBe(200)
      const { id } = response.json<{ id: string }>()
      expect(id).not.toBe(hex(other))
      expect(await stored(other)).toBeNull()
      expect(await stored(new ObjectId(id))).toMatchObject({ _id: new ObjectId(id) })
    })

    it('every account may create one (quick entry)', async () => {
      const response = await post(saisie, body())
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({ ownerId: hex(saisieAccount._id), authorRole: 'BENEV' })
    })

    it('a NO_LINK template: clientId stored as received (a string, or null)', async () => {
      const withClient = await post(admin, body({ formId: hex(registration._id), clientId: hex(leo._id), values: {} }))
      expect(withClient.statusCode).toBe(200)
      const linked = await stored(new ObjectId(withClient.json<{ id: string }>().id))
      expect(linked!.clientId).toBe(hex(leo._id))
      const without = await post(admin, body({ formId: hex(registration._id), clientId: null, values: {} }))
      expect((await stored(new ObjectId(without.json<{ id: string }>().id)))!.clientId).toBeNull()
      // Not checked for a NO_LINK template, as before.
      const unknown = await post(admin, body({ formId: hex(registration._id), clientId: hex(new ObjectId()) }))
      expect(unknown.statusCode).toBe(200)
    })

    it.each([
      ['an unknown template', { formId: hex(new ObjectId()) }, { message: 'Form does not exist' }],
      [
        'an invalid status',
        { status: 'DONE' },
        { message: 'Document does not respect Form Schema', errors: { status: 'oneOf' } },
      ],
      [
        'a missing date',
        { documentDate: '' },
        { message: 'Document does not respect Form Schema', errors: { documentDate: 'required' } },
      ],
      [
        'no client for a MANDATORY template',
        { clientId: null },
        { message: 'Document does not respect Form Schema', errors: { clientId: 'required' } },
      ],
      ['an unknown client', { clientId: hex(new ObjectId()) }, { message: 'Client does not exist' }],
      [
        'invalid values (required on a draft too)',
        { status: 'DRAFT', values: { c3: '1999-12-31', c5: ['9'] } },
        {
          message: 'Document does not respect Form Schema',
          errors: { 'values.c2': 'required', 'values.c3': 'isGte', 'values.c5': 'oneOf' },
        },
      ],
      [
        'a field Mongo would read as an operator',
        { $where: 'x' },
        { message: 'Document does not respect Form Schema', errors: { $where: 'invalidKey' } },
      ],
    ])('400 on %s', async (_case, fields, expected) => {
      const response = await post(admin, body(fields))
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual(expected)
    })

    it.each([0, true, ['2024-06-03T00:00:00.000Z'], {}])('400 on a documentDate of %j', async (documentDate) => {
      const response = await post(admin, body({ documentDate }))
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({
        message: 'Document does not respect Form Schema',
        errors: { documentDate: 'required' },
      })
    })

    it('400 on a malformed body', async () => {
      for (const fields of [{ formId: 'nope' }, { clientId: 'nope' }, { values: 'text' }]) {
        const response = await post(admin, body(fields))
        expect(response.statusCode).toBe(400)
        expect(response.json()).toMatchObject({ message: 'Given entity does not respect Schema' })
      }
      expect((await post(admin, body({ clientId: 'nope' }))).json()).toEqual({
        message: 'Given entity does not respect Schema',
        errors: { clientId: 'objectId' },
      })
    })

    it('403 on a blocked client file, whatever the template', async () => {
      for (const formId of [meeting._id, registration._id]) {
        const response = await post(intervenant, body({ formId: hex(formId), clientId: hex(blocked._id) }))
        expect(response.statusCode).toBe(403)
        expect(response.json()).toEqual({ message: 'access forbidden' })
      }
    })
  })

  describe('PUT /client-documents/:id', () => {
    const put = (inject: Inject, id: ObjectId, payload: object) =>
      inject({ method: 'PUT', url: `/api/client-documents/${hex(id)}`, payload })

    it('writes the body’s fields; author, createdOn and isArchived frozen; stored fields it leaves out stay', async () => {
      const document = await insert({
        ...testDocument(meeting, saisieAccount._id, camille._id, { status: 'DRAFT' }),
        legacyStored: 'stays',
      } as ClientDocumentDoc)
      const response = await put(
        admin,
        document._id,
        body({
          id: hex(document._id),
          ownerId: hex(adminAccount._id),
          authorName: 'Usurpateur',
          authorRole: 'DIREC',
          createdOn: '2001-01-01T00:00:00.000Z',
          modifiedOn: '2001-01-01T00:00:00.000Z',
          isArchived: true,
        }),
      )
      expect(response.statusCode).toBe(200)
      const after = await stored(document._id)
      expect(after).toEqual({
        ...document,
        clientId: camille._id,
        status: 'COMPLETE',
        documentDate: new Date('2024-06-03T00:00:00.000Z'),
        values: {
          c2: 'Retour au travail',
          c3: new Date('2024-06-02T00:00:00.000Z'),
          c4: '<p>Suivi <strong>régulier</strong></p>',
          c5: ['2'],
          legacy: 'kept',
        },
        legacyField: { kept: true },
        modifiedOn: expect.any(Date) as Date,
      })
      expect(after!.modifiedOn.getTime()).toBeGreaterThan(T0.getTime())
      // The changed document, as stored: the frontend puts it in its cache.
      expect(response.json()).toMatchObject({
        ownerId: hex(saisieAccount._id),
        authorName: 'Prénom Auteur',
        createdOn: T0.toISOString(),
        isArchived: false,
        legacyStored: 'stays',
        status: 'COMPLETE',
        documentDate: '2024-06-03T00:00:00.000Z',
        values: { c2: 'Retour au travail', c3: '2024-06-02T00:00:00.000Z' },
        modifiedOn: after!.modifiedOn.toISOString(),
      })
    })

    it('keeps the stored id whatever the body sends', async () => {
      const document = await insert(testDocument(meeting, adminAccount._id, camille._id))
      const other = new ObjectId()
      const response = await put(admin, document._id, body({ id: hex(other), _id: hex(other) }))
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({ id: hex(document._id) })
      expect(await stored(other)).toBeNull()
      expect(await stored(document._id)).toMatchObject({ status: 'COMPLETE', documentDate: expect.any(Date) as Date })
    })

    it('a completed evolution note: its author only', async () => {
      const completed = await insert(testDocument(note, adminAccount._id, camille._id, { values: { c2: '<p>a</p>' } }))
      const noteBody = body({ formId: hex(note._id), values: { c2: '<p>b</p>' } })
      expect((await put(intervenant, completed._id, noteBody)).statusCode).toBe(403)
      expect((await put(admin, completed._id, noteBody)).statusCode).toBe(200)
      const draft = await insert(
        testDocument(note, adminAccount._id, camille._id, { status: 'DRAFT', values: { c2: '<p>a</p>' } }),
      )
      expect((await put(intervenant, draft._id, noteBody)).statusCode).toBe(200)
    })

    it('another document: its author, or clientFiles.access', async () => {
      const document = await insert(testDocument(meeting, saisieAccount._id, camille._id))
      expect((await put(coordo, document._id, body())).statusCode).toBe(403)
      expect((await put(saisie, document._id, body())).statusCode).toBe(200)
      expect((await put(intervenant, document._id, body())).statusCode).toBe(200)
      const response = await put(saisie, docs.adminMeeting._id, body())
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({ message: 'Access denied' })
    })

    it('403 on a blocked client file, stored or sent', async () => {
      expect((await put(intervenant, docs.onBlocked._id, body())).json()).toEqual({ message: 'access forbidden' })
      const document = await insert(testDocument(meeting, intervenantAccount._id, camille._id))
      const moved = await put(intervenant, document._id, body({ clientId: hex(blocked._id) }))
      expect(moved.statusCode).toBe(403)
      expect((await stored(document._id))!.clientId).toEqual(camille._id)
    })

    it('400 on another template: formId is frozen', async () => {
      const document = await insert(testDocument(meeting, adminAccount._id, camille._id))
      for (const formId of [note._id, registration._id, new ObjectId()]) {
        const response = await put(admin, document._id, body({ formId: hex(formId), values: { c2: '<p>a</p>' } }))
        expect(response.statusCode).toBe(400)
        expect(response.json()).toEqual({
          message: 'Document does not respect Form Schema',
          errors: { formId: 'frozen' },
        })
      }
      expect(await stored(document._id)).toEqual(document)
    })

    it('404 when the document disappears during the update', async () => {
      const document = await insert(testDocument(meeting, adminAccount._id, camille._id))
      vi.spyOn(app().collections.clientDocuments, 'findOneAndUpdate').mockResolvedValueOnce(null)
      expect((await put(admin, document._id, body())).statusCode).toBe(404)
    })

    it('404 on an unknown document, 400 on invalid values', async () => {
      expect((await put(admin, new ObjectId(), body())).statusCode).toBe(404)
      const response = await put(admin, docs.adminMeeting._id, body({ values: {} }))
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({
        message: 'Document does not respect Form Schema',
        errors: { 'values.c2': 'required' },
      })
    })
  })

  describe('notifications', () => {
    it('a document without a client file notifies nobody', async () => {
      const { clientFeedSubscriptions, notifications } = app().collections
      await clientFeedSubscriptions.insertOne({
        ...subscription(intervenantAccount._id, new ObjectId()),
        clientId: null,
      } as unknown as ClientFeedSubscriptionDoc)
      const response = await admin({
        method: 'POST',
        url: '/api/client-documents',
        payload: body({ formId: hex(registration._id), clientId: null, values: {} }),
      })
      expect(response.statusCode).toBe(200)
      const id = new ObjectId(response.json<{ id: string }>().id)
      expect(await notifications.find({ targetId: id }).toArray()).toEqual([])
    })

    it('created on creation and change, for every follower but the author (old fields and types)', async () => {
      const marie = testClient('Marie', 'Côté')
      const { clientFiles, clientFeedSubscriptions, notifications } = app().collections
      await clientFiles.insertOne(marie)
      await clientFeedSubscriptions.insertMany([
        subscription(adminAccount._id, marie._id),
        subscription(intervenantAccount._id, marie._id),
      ])
      const created = await admin({
        method: 'POST',
        url: '/api/client-documents',
        payload: body({ clientId: hex(marie._id) }),
      })
      const id = new ObjectId(created.json<{ id: string }>().id)
      expect(await notifications.find({ targetId: id }, { projection: { _id: 0 } }).toArray()).toEqual([
        {
          type: 'CLIENT_DOCUMENT_CREATED',
          clientId: marie._id,
          formId: meeting._id,
          userId: intervenantAccount._id,
          targetId: id,
          isRead: false,
          isArchived: false,
          createdOn: expect.any(Date) as Date,
          modifiedOn: expect.any(Date) as Date,
        },
      ])
      await intervenant({
        method: 'PUT',
        url: `/api/client-documents/${hex(id)}`,
        payload: body({ clientId: hex(marie._id) }),
      })
      const types = await notifications.find({ targetId: id }).toArray()
      expect(types.map(({ type, userId }) => [type, userId])).toEqual([
        ['CLIENT_DOCUMENT_CREATED', intervenantAccount._id],
        ['CLIENT_DOCUMENT_MODIFIED', adminAccount._id],
      ])
    })

    it('a clientId stored as a string notifies too, as the mock (the old server found no follower)', async () => {
      const noah = testClient('Noah', 'Lavoie')
      const { clientFiles, clientFeedSubscriptions, notifications } = app().collections
      await clientFiles.insertOne(noah)
      await clientFeedSubscriptions.insertOne(subscription(intervenantAccount._id, noah._id))
      const response = await admin({
        method: 'POST',
        url: '/api/client-documents',
        payload: body({ formId: hex(registration._id), clientId: hex(noah._id), values: {} }),
      })
      const id = new ObjectId(response.json<{ id: string }>().id)
      expect((await stored(id))!.clientId).toBe(hex(noah._id))
      expect(await notifications.find({ targetId: id }).toArray()).toEqual([
        expect.objectContaining({ clientId: noah._id, formId: registration._id, userId: intervenantAccount._id }),
      ])
    })
  })

  describe('DELETE /client-documents (archives)', () => {
    const remove = (inject: Inject, ids: (ObjectId | string)[]) =>
      inject({ method: 'DELETE', url: '/api/client-documents', payload: ids.map(String) })

    it('archives them and deletes their notifications', async () => {
      const first = await insert(testDocument(meeting, saisieAccount._id, camille._id))
      const second = await insert(testDocument(registration, saisieAccount._id, hex(leo._id)))
      const other = await insert(testDocument(meeting, saisieAccount._id, camille._id))
      const { notifications } = app().collections
      await notifications.insertMany([
        notification(adminAccount._id, camille._id, first._id),
        notification(intervenantAccount._id, leo._id, second._id),
        notification(adminAccount._id, camille._id, other._id),
      ])
      const response = await remove(saisie, [first._id, second._id])
      expect(response.statusCode).toBe(204)
      expect(response.body).toBe('')
      expect((await stored(first._id))!.isArchived).toBe(true)
      expect((await stored(second._id))!).toEqual({ ...second, isArchived: true })
      expect((await stored(other._id))!.isArchived).toBe(false)
      expect(await notifications.countDocuments({ targetId: { $in: [first._id, second._id] } })).toBe(0)
      expect(await notifications.countDocuments({ targetId: other._id })).toBe(1)
    })

    it('refuses the whole batch: 404 for an unknown id, 403 for a document the user may not change', async () => {
      const mine = await insert(testDocument(meeting, saisieAccount._id, camille._id))
      expect((await remove(saisie, [mine._id, new ObjectId()])).statusCode).toBe(404)
      const refused = await remove(saisie, [mine._id, docs.adminMeeting._id])
      expect(refused.statusCode).toBe(403)
      expect(refused.json()).toEqual({ message: 'Access denied' })
      const completedNote = await insert(testDocument(note, adminAccount._id, camille._id))
      expect((await remove(intervenant, [completedNote._id])).statusCode).toBe(403)
      expect((await remove(intervenant, [docs.onBlocked._id])).json()).toEqual({ message: 'access forbidden' })
      for (const id of [mine._id, docs.adminMeeting._id, completedNote._id, docs.onBlocked._id]) {
        expect((await stored(id))!.isArchived).toBe(false)
      }
    })

    it('400 without ids', async () => {
      expect((await remove(admin, [])).json()).toEqual({ message: 'no ids provided in the body' })
    })
  })

  describe('GET /client-documents/my-incomplete/list', () => {
    it('the user’s active drafts with their client file (either stored form; null without one), blocked ones left out', async () => {
      const response = await intervenant({ method: 'GET', url: '/api/client-documents/my-incomplete/list' })
      expect(response.statusCode).toBe(200)
      const drafts =
        response.json<(Record<string, unknown> & { id: string; client: Record<string, unknown> | null })[]>()
      expect(idsOf(drafts)).toEqual(
        sorted([docs.intervenantDraft._id, docs.intervenantStringDraft._id, docs.intervenantNoClientDraft._id]),
      )
      const byId = new Map(drafts.map((draft) => [draft.id, draft]))
      expect(byId.get(hex(docs.intervenantDraft._id))).toMatchObject({
        status: 'DRAFT',
        ownerId: hex(intervenantAccount._id),
        client: {
          id: hex(camille._id),
          firstName: 'Camille',
          lastName: 'Tremblay',
          birthDate: '1990-04-12T00:00:00.000Z',
        },
      })
      expect(byId.get(hex(docs.intervenantDraft._id))?.client).not.toHaveProperty('fullName')
      expect(byId.get(hex(docs.intervenantStringDraft._id))?.client).toMatchObject({ id: hex(leo._id) })
      expect(byId.get(hex(docs.intervenantNoClientDraft._id))?.client).toBeNull()
    })

    it('reads only the client files of the drafts', async () => {
      const { clientFiles } = app().collections
      const original = clientFiles.find.bind(clientFiles)
      const reads: FindCursor<ClientFileDoc>[] = []
      const spy = vi.spyOn(clientFiles, 'find').mockImplementation((...args: Parameters<typeof original>) => {
        const cursor = original(...args)
        reads.push(cursor.clone())
        return cursor
      })
      await intervenant({ method: 'GET', url: '/api/client-documents/my-incomplete/list' })
      spy.mockRestore()
      expect(reads).toHaveLength(1)
      expect(sorted((await reads[0].toArray()).map(({ _id }) => _id))).toEqual(sorted([camille._id, leo._id]))
    })

    it('every account, its own drafts only', async () => {
      const response = await saisie({ method: 'GET', url: '/api/client-documents/my-incomplete/list' })
      expect(response.statusCode).toBe(200)
      expect(idsOf(response.json())).toEqual(expect.arrayContaining([hex(docs.saisieMeeting._id)]) as string[])
      for (const draft of response.json<{ ownerId: string }[]>()) expect(draft.ownerId).toBe(hex(saisieAccount._id))
    })
  })
})
