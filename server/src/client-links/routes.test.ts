import { type FindCursor, ObjectId } from 'mongodb'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { ClientFileDoc, ClientLinkDoc } from '../db/collections'
import { type Inject, signIn, testAccounts } from '../testing/accounts'
import { T0, testClient, testClientForm } from '../testing/clients'
import { setupTestApp } from '../testing/test-app'

const link = (clientId1: ObjectId, clientId2: ObjectId): ClientLinkDoc => ({
  _id: new ObjectId(),
  clientId1,
  clientId2,
  createdOn: T0,
  modifiedOn: T0,
})

describe('client links', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  const accounts = testAccounts()
  const camille = testClient('Camille', 'Tremblay', { clientTypeId: '2' })
  const leo = testClient('Léo', 'Gagnon')
  const zoe = testClient('Zoé', 'Roy')
  const blocked = testClient('Bloqué', 'Pour-Intervenant')
  const deletedId = new ObjectId()
  const links = {
    camilleLeo: link(camille._id, leo._id),
    zoeCamille: link(zoe._id, camille._id),
    camilleDeleted: link(camille._id, deletedId),
    camilleBlocked: link(camille._id, blocked._id),
    leoZoe: link(leo._id, zoe._id),
  }
  let admin: Inject
  let intervenant: Inject
  let saisie: Inject

  const url = (clientId: ObjectId) => `/api/client-files/${clientId.toHexString()}/client-links`

  beforeAll(async () => {
    const { userAccounts, clientFiles, formTemplates, clientLinks, blockedFiles } = app().collections
    await userAccounts.insertMany(Object.values(accounts))
    await formTemplates.insertOne(testClientForm())
    await clientFiles.insertMany([camille, leo, zoe, blocked])
    await clientLinks.insertMany(Object.values(links))
    await blockedFiles.insertOne({
      _id: new ObjectId(),
      userId: accounts.intervenant._id,
      clientId: blocked._id,
      createdOn: T0,
      modifiedOn: T0,
    })
    ;[admin, intervenant, saisie] = await Promise.all(
      ['admin', 'intervenant', 'saisie'].map((username) => signIn(app(), username)),
    )
  })

  it.each(['GET', 'POST', 'DELETE'] as const)('%s needs clientFiles.access', async (method) => {
    expect((await saisie({ method, url: url(camille._id), payload: [] })).statusCode).toBe(403)
  })

  describe('GET', () => {
    it('lists both directions, the other end joined with its type label (null once deleted)', async () => {
      const response = await admin({ method: 'GET', url: url(camille._id) })
      expect(response.statusCode).toBe(200)
      const body = response.json<{ id: string; client: Record<string, unknown> | null }[]>()
      expect(body.map(({ id }) => id).toSorted()).toEqual(
        [links.camilleLeo, links.zoeCamille, links.camilleDeleted, links.camilleBlocked]
          .map(({ _id }) => _id.toHexString())
          .toSorted(),
      )
      expect(body.find(({ id }) => id === links.camilleLeo._id.toHexString())).toEqual({
        id: links.camilleLeo._id.toHexString(),
        clientId1: camille._id.toHexString(),
        clientId2: leo._id.toHexString(),
        createdOn: T0.toISOString(),
        modifiedOn: T0.toISOString(),
        client: expect.objectContaining({
          id: leo._id.toHexString(),
          firstName: 'Léo',
          clientType: 'Adulte',
        }) as unknown,
      })
      expect(body.find(({ id }) => id === links.zoeCamille._id.toHexString())?.client).toMatchObject({
        firstName: 'Zoé',
      })
      expect(body.find(({ id }) => id === links.camilleDeleted._id.toHexString())?.client).toBeNull()
    })

    it('reads the other ends only from the client files', async () => {
      const { clientFiles } = app().collections
      const original = clientFiles.find.bind(clientFiles)
      const reads: FindCursor<ClientFileDoc>[] = []
      const spy = vi.spyOn(clientFiles, 'find').mockImplementation((...args: Parameters<typeof original>) => {
        const cursor = original(...args)
        reads.push(cursor.clone())
        return cursor
      })
      await admin({ method: 'GET', url: url(zoe._id) })
      spy.mockRestore()
      expect(reads).toHaveLength(1)
      expect(
        (await reads[0].toArray()).map(({ _id }) => _id.toHexString()).toSorted((a, b) => a.localeCompare(b)),
      ).toEqual([camille._id, leo._id].map((id) => id.toHexString()).toSorted((a, b) => a.localeCompare(b)))
    })

    it('leaves out the links to a file blocked for the user; 403 on the blocked file itself', async () => {
      const response = await intervenant({ method: 'GET', url: url(camille._id) })
      expect(response.json<{ id: string }[]>().map(({ id }) => id)).not.toContain(
        links.camilleBlocked._id.toHexString(),
      )
      const forbidden = await intervenant({ method: 'GET', url: url(blocked._id) })
      expect(forbidden.statusCode).toBe(403)
      expect(forbidden.json()).toEqual({ message: 'access forbidden' })
    })

    it('404 on a malformed id', async () => {
      expect((await admin({ method: 'GET', url: '/api/client-files/nope/client-links' })).statusCode).toBe(404)
    })
  })

  describe('POST', () => {
    it('links, with the old stored types, and notifies the followers of both ends but the author', async () => {
      const marie = testClient('Marie', 'Côté')
      const noah = testClient('Noah', 'Lavoie')
      const { clientFiles, clientFeedSubscriptions, clientLinks, notifications } = app().collections
      await clientFiles.insertMany([marie, noah])
      await clientFeedSubscriptions.insertMany(
        [
          [accounts.admin._id, marie._id],
          [accounts.intervenant._id, marie._id],
          [accounts.coordo._id, noah._id],
        ].map(([userId, clientId]) => ({
          _id: new ObjectId(),
          userId,
          clientId,
          fromDate: T0,
          isArchived: false,
          createdOn: T0,
          modifiedOn: T0,
        })),
      )
      const response = await admin({
        method: 'POST',
        url: url(noah._id),
        payload: { clientId1: noah._id.toHexString(), clientId2: marie._id.toHexString() },
      })
      expect(response.statusCode).toBe(200)
      const id = new ObjectId(response.json<{ id: string }>().id)
      const stored = await clientLinks.findOne({ _id: id })
      expect(stored).toEqual({
        _id: id,
        clientId1: noah._id,
        clientId2: marie._id,
        createdOn: expect.any(Date) as Date,
        modifiedOn: expect.any(Date) as Date,
      })
      expect(response.json()).toEqual({
        id: id.toHexString(),
        clientId1: noah._id.toHexString(),
        clientId2: marie._id.toHexString(),
        createdOn: stored!.createdOn.toISOString(),
        modifiedOn: stored!.modifiedOn.toISOString(),
      })
      const created = await notifications.find({ targetId: id }, { projection: { _id: 0 } }).toArray()
      expect(created.toSorted((a, b) => a.userId.toHexString().localeCompare(b.userId.toHexString()))).toEqual(
        [
          { userId: accounts.intervenant._id, clientId: marie._id },
          { userId: accounts.coordo._id, clientId: noah._id },
        ]
          .map(({ userId, clientId }) => ({
            type: 'CLIENT_LINK_CREATED',
            clientId,
            formId: null,
            userId,
            targetId: id,
            isRead: false,
            isArchived: false,
            createdOn: expect.any(Date) as Date,
            modifiedOn: expect.any(Date) as Date,
          }))
          .toSorted((a, b) => a.userId.toHexString().localeCompare(b.userId.toHexString())),
      )
    })

    it.each([
      ['a link to self', () => [camille._id, camille._id, camille._id], 400, 'Cannot link client file to self'],
      [
        'a link not involving the URL client',
        () => [camille._id, leo._id, zoe._id],
        400,
        'The link does not involve this client',
      ],
      [
        'a missing end',
        () => [camille._id, camille._id, new ObjectId()],
        400,
        'At least one end of the link does not exist',
      ],
      ['an existing link, either way', () => [camille._id, leo._id, camille._id], 400, 'This link already exists'],
      ['an existing link, reversed', () => [leo._id, camille._id, leo._id], 400, 'This link already exists'],
    ])('refuses %s', async (_name, ends, status, message) => {
      const [clientId, clientId1, clientId2] = ends()
      const response = await admin({
        method: 'POST',
        url: url(clientId),
        payload: { clientId1: clientId1.toHexString(), clientId2: clientId2.toHexString() },
      })
      expect(response.statusCode).toBe(status)
      expect(response.json()).toMatchObject({ message })
    })

    it('403 when an end is blocked for the user; 400 on a malformed body', async () => {
      const forbidden = await intervenant({
        method: 'POST',
        url: url(camille._id),
        payload: { clientId1: camille._id.toHexString(), clientId2: blocked._id.toHexString() },
      })
      expect(forbidden.statusCode).toBe(403)
      const invalid = await admin({
        method: 'POST',
        url: url(camille._id),
        payload: { clientId1: camille._id.toHexString() },
      })
      expect(invalid.statusCode).toBe(400)
      expect(invalid.json()).toMatchObject({ message: 'Given entity does not respect Schema' })
    })
  })

  describe('DELETE', () => {
    it("deletes the URL client's links only, with their notifications", async () => {
      const { clientLinks, notifications } = app().collections
      await notifications.insertOne({
        _id: new ObjectId(),
        type: 'CLIENT_LINK_CREATED',
        clientId: leo._id,
        formId: null,
        userId: accounts.admin._id,
        targetId: links.camilleLeo._id,
        isRead: false,
        isArchived: false,
        createdOn: T0,
        modifiedOn: T0,
      })
      const payload = [links.camilleLeo._id, links.leoZoe._id].map((id) => id.toHexString())
      const response = await admin({ method: 'DELETE', url: url(camille._id), payload })
      expect(response.statusCode).toBe(204)
      expect(await clientLinks.countDocuments({ _id: links.camilleLeo._id })).toBe(0)
      expect(await clientLinks.countDocuments({ _id: links.leoZoe._id })).toBe(1)
      expect(await notifications.countDocuments({ targetId: links.camilleLeo._id })).toBe(0)
    })

    it('ignores a link to a file blocked for the user (absent from their list)', async () => {
      const payload = [links.camilleBlocked._id.toHexString()]
      const response = await intervenant({ method: 'DELETE', url: url(camille._id), payload })
      expect(response.statusCode).toBe(204)
      expect(await app().collections.clientLinks.countDocuments({ _id: links.camilleBlocked._id })).toBe(1)
    })

    it('403 on a blocked file, 400 without ids', async () => {
      const payload = [links.camilleBlocked._id.toHexString()]
      expect((await intervenant({ method: 'DELETE', url: url(blocked._id), payload })).statusCode).toBe(403)
      expect((await admin({ method: 'DELETE', url: url(camille._id), payload: [] })).statusCode).toBe(400)
    })
  })
})
