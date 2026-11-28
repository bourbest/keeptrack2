import { ObjectId } from 'mongodb'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { ClientFeedSubscriptionDoc, NotificationDoc } from '../db/collections'
import { type Inject, signIn, testAccounts } from '../testing/accounts'
import { T0, testClient } from '../testing/clients'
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

const notification = (userId: ObjectId, clientId: ObjectId): NotificationDoc => ({
  _id: new ObjectId(),
  type: 'CLIENT_FILE_CREATED',
  clientId,
  formId: null,
  userId,
  targetId: new ObjectId(),
  isRead: false,
  isArchived: false,
  createdOn: T0,
  modifiedOn: T0,
})

describe('client feed subscriptions', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  const accounts = testAccounts()
  const camille = testClient('Camille', 'Tremblay')
  const leo = testClient('Léo', 'Gagnon')
  const blocked = testClient('Bloqué', 'Pour-Intervenant')
  const former = testClient('Ancien', 'Suivi')
  const subscriptions = {
    adminCamille: subscription(accounts.admin._id, camille._id),
    adminLeo: subscription(accounts.admin._id, leo._id),
    intervenantCamille: subscription(accounts.intervenant._id, camille._id),
    intervenantBlocked: subscription(accounts.intervenant._id, blocked._id),
    adminFormer: { ...subscription(accounts.admin._id, former._id), isArchived: true },
  }
  let admin: Inject
  let intervenant: Inject
  let saisie: Inject

  const URL = '/api/client-feed-subscriptions'

  beforeAll(async () => {
    const { userAccounts, clientFiles, clientFeedSubscriptions, blockedFiles } = app().collections
    await userAccounts.insertMany(Object.values(accounts))
    await clientFiles.insertMany([camille, leo, blocked, former])
    await clientFeedSubscriptions.insertMany(Object.values(subscriptions))
    // The real index (initdb): a concurrent duplicate is refused by Mongo.
    await clientFeedSubscriptions.createIndex({ userId: 1, clientId: 1 }, { unique: true })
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

  it.each(['GET', 'POST', 'DELETE'] as const)('%s needs clientFiles.readContent', async (method) => {
    expect((await saisie({ method, url: URL, payload: [] })).statusCode).toBe(403)
  })

  describe('GET', () => {
    it("lists the user's own, filtered by client file", async () => {
      const all = await admin({ method: 'GET', url: URL })
      expect(all.statusCode).toBe(200)
      expect(all.json()).toMatchObject({ totalCount: 2 })
      const one = await admin({ method: 'GET', url: `${URL}?clientId=${camille._id.toHexString()}` })
      expect(one.json()).toEqual({
        totalCount: 1,
        entities: [
          {
            id: subscriptions.adminCamille._id.toHexString(),
            clientId: camille._id.toHexString(),
            userId: accounts.admin._id.toHexString(),
            fromDate: T0.toISOString(),
            isArchived: false,
            createdOn: T0.toISOString(),
            modifiedOn: T0.toISOString(),
          },
        ],
      })
    })

    it('only the archived ones with isArchived=true', async () => {
      const archived = await admin({ method: 'GET', url: `${URL}?isArchived=true` })
      expect(archived.json()).toMatchObject({
        totalCount: 1,
        entities: [{ id: subscriptions.adminFormer._id.toHexString(), isArchived: true }],
      })
    })

    it('leaves out the files blocked for the user', async () => {
      const all = await intervenant({ method: 'GET', url: URL })
      expect(all.json()).toMatchObject({ totalCount: 1, entities: [{ clientId: camille._id.toHexString() }] })
      const one = await intervenant({ method: 'GET', url: `${URL}?clientId=${blocked._id.toHexString()}` })
      expect(one.json()).toEqual({ totalCount: 0, entities: [] })
    })

    it('400 on a malformed clientId', async () => {
      const response = await admin({ method: 'GET', url: `${URL}?clientId=nope` })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ message: 'Invalid filters parameters' })
    })
  })

  describe('POST', () => {
    it('subscribes the signed-in user, whatever the body says, with the old stored types', async () => {
      const response = await intervenant({
        method: 'POST',
        url: URL,
        payload: {
          clientId: leo._id.toHexString(),
          userId: accounts.admin._id.toHexString(),
          fromDate: T0.toISOString(),
        },
      })
      expect(response.statusCode).toBe(200)
      const id = new ObjectId(response.json<{ id: string }>().id)
      const stored = await app().collections.clientFeedSubscriptions.findOne({ _id: id })
      expect(stored).toEqual({
        _id: id,
        clientId: leo._id,
        userId: accounts.intervenant._id,
        fromDate: T0,
        isArchived: false,
        createdOn: expect.any(Date) as Date,
        modifiedOn: expect.any(Date) as Date,
      })
      expect(response.json()).toMatchObject({
        userId: accounts.intervenant._id.toHexString(),
        fromDate: T0.toISOString(),
      })
    })

    it('refuses a second subscription, an unknown client file, a blocked one, an invalid body', async () => {
      const post = (user: Inject, clientId: ObjectId, fromDate = T0.toISOString()) =>
        user({ method: 'POST', url: URL, payload: { clientId: clientId.toHexString(), fromDate } })
      const twice = await post(admin, camille._id)
      expect(twice.statusCode).toBe(400)
      expect(twice.json()).toEqual({ message: 'Already subscribed', code: 'duplicateKey' })
      // A concurrent subscription between the check and the write: the unique index refuses it, same answer.
      const check = vi.spyOn(app().collections.clientFeedSubscriptions, 'findOne').mockResolvedValueOnce(null)
      const raced = await post(admin, camille._id)
      check.mockRestore()
      expect(raced.json()).toEqual({ message: 'Already subscribed', code: 'duplicateKey' })
      // Any other write error is not "already subscribed".
      const { clientFeedSubscriptions } = app().collections
      const check2 = vi.spyOn(clientFeedSubscriptions, 'findOne').mockResolvedValueOnce(null)
      const insert = vi.spyOn(clientFeedSubscriptions, 'insertOne').mockRejectedValueOnce(new Error('disk full'))
      const failed = await post(admin, camille._id)
      check2.mockRestore()
      insert.mockRestore()
      expect(failed.statusCode).toBe(500)
      expect((await post(admin, new ObjectId())).json()).toEqual({ message: 'Client does not exist' })
      expect((await post(intervenant, blocked._id)).statusCode).toBe(403)
      expect((await post(admin, leo._id, 'never')).statusCode).toBe(400)
      expect((await admin({ method: 'POST', url: URL, payload: { fromDate: T0.toISOString() } })).statusCode).toBe(400)
    })
  })

  describe('DELETE', () => {
    it("deletes the user's own only, with their notifications about these client files", async () => {
      const { clientFeedSubscriptions, notifications } = app().collections
      const mine = notification(accounts.admin._id, leo._id)
      const others = [notification(accounts.admin._id, camille._id), notification(accounts.intervenant._id, leo._id)]
      await notifications.insertMany([mine, ...others])
      const payload = [subscriptions.adminLeo._id, subscriptions.intervenantCamille._id].map((id) => id.toHexString())
      const response = await admin({ method: 'DELETE', url: URL, payload })
      expect(response.statusCode).toBe(204)
      expect(await clientFeedSubscriptions.countDocuments({ _id: subscriptions.adminLeo._id })).toBe(0)
      expect(await clientFeedSubscriptions.countDocuments({ _id: subscriptions.intervenantCamille._id })).toBe(1)
      expect(await notifications.countDocuments({ _id: mine._id })).toBe(0)
      expect(await notifications.countDocuments({ _id: { $in: others.map(({ _id }) => _id) } })).toBe(2)
    })

    it('400 without ids', async () => {
      expect((await admin({ method: 'DELETE', url: URL, payload: [] })).statusCode).toBe(400)
    })
  })
})
