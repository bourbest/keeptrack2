import { ObjectId } from 'mongodb'
import { beforeAll, describe, expect, it } from 'vitest'
import type { NotificationDoc } from '../db/collections'
import { type Inject, signIn, testAccounts } from '../testing/accounts'
import { T0 } from '../testing/clients'
import { setupTestApp } from '../testing/test-app'

const hex = (id: ObjectId) => id.toHexString()

const notification = (
  userId: ObjectId,
  clientId: ObjectId,
  fields: Partial<NotificationDoc> = {},
): NotificationDoc => ({
  _id: new ObjectId(),
  type: 'CLIENT_DOCUMENT_CREATED',
  clientId,
  formId: new ObjectId(),
  userId,
  targetId: new ObjectId(),
  isRead: false,
  isArchived: false,
  createdOn: T0,
  modifiedOn: T0,
  ...fields,
})

const idsOf = (body: { entities: { id: string }[] }) => body.entities.map(({ id }) => id).toSorted()

const sorted = (notifications: NotificationDoc[]) => notifications.map(({ _id }) => hex(_id)).toSorted()

describe('notifications', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  const accounts = testAccounts()
  const { admin: adminAccount, intervenant: intervenantAccount } = accounts
  const clientId = new ObjectId()
  const blockedId = new ObjectId()
  const later = new Date('2024-06-01T08:00:00.000Z')
  const mine = {
    unread: notification(intervenantAccount._id, clientId),
    link: notification(intervenantAccount._id, clientId, {
      type: 'CLIENT_LINK_CREATED',
      formId: null,
      createdOn: later,
    }),
    read: notification(intervenantAccount._id, clientId, { isRead: true }),
    archived: notification(intervenantAccount._id, clientId, { isArchived: true }),
    blocked: notification(intervenantAccount._id, blockedId),
  }
  const others = notification(adminAccount._id, clientId)
  let admin: Inject
  let intervenant: Inject
  let saisie: Inject

  beforeAll(async () => {
    const { userAccounts, notifications, blockedFiles } = app().collections
    await userAccounts.insertMany(Object.values(accounts))
    await notifications.insertMany([...Object.values(mine), others])
    await blockedFiles.insertOne({
      _id: new ObjectId(),
      userId: intervenantAccount._id,
      clientId: blockedId,
      createdOn: T0,
      modifiedOn: T0,
    })
    ;[admin, intervenant, saisie] = await Promise.all(
      ['admin', 'intervenant', 'saisie'].map((username) => signIn(app(), username)),
    )
  })

  describe('GET', () => {
    const list = (inject: Inject, query = '') => inject({ method: 'GET', url: `/api/notifications${query}` })

    it('the user’s own, archived and blocked client files’ left out', async () => {
      const response = await list(intervenant)
      expect(response.statusCode).toBe(200)
      const body = response.json<{ totalCount: number; entities: { id: string }[] }>()
      expect(idsOf(body)).toEqual(sorted([mine.unread, mine.link, mine.read]))
      expect(body.totalCount).toBe(3)
      expect(body.entities.find(({ id }) => id === hex(mine.link._id))).toEqual({
        id: hex(mine.link._id),
        type: 'CLIENT_LINK_CREATED',
        clientId: hex(clientId),
        formId: null,
        userId: hex(intervenantAccount._id),
        targetId: hex(mine.link.targetId),
        isRead: false,
        isArchived: false,
        createdOn: later.toISOString(),
        modifiedOn: T0.toISOString(),
      })
    })

    it('filters: isRead, fromDate (created after it)', async () => {
      expect(idsOf((await list(intervenant, '?isRead=false')).json())).toEqual(sorted([mine.unread, mine.link]))
      expect(idsOf((await list(intervenant, '?isRead=true')).json())).toEqual(sorted([mine.read]))
      expect(idsOf((await list(intervenant, `?fromDate=${T0.toISOString()}`)).json())).toEqual(sorted([mine.link]))
    })

    it('every account', async () => {
      expect((await list(saisie)).json()).toEqual({ totalCount: 0, entities: [] })
      expect(idsOf((await list(admin)).json())).toEqual(sorted([others]))
    })

    it('400 on an invalid filter', async () => {
      for (const query of ['?isRead=yes', '?fromDate=never']) {
        const response = await list(intervenant, query)
        expect(response.statusCode).toBe(400)
        expect(response.json()).toMatchObject({ message: 'Invalid filters parameters' })
      }
      expect((await list(intervenant, '?fromDate=never')).json()).toEqual({
        message: 'Invalid filters parameters',
        errors: { fromDate: 'date' },
      })
    })
  })

  describe('DELETE (read)', () => {
    it('deletes the user’s own only', async () => {
      const { notifications } = app().collections
      const response = await intervenant({
        method: 'DELETE',
        url: '/api/notifications',
        payload: [hex(mine.unread._id), hex(others._id)],
      })
      expect(response.statusCode).toBe(204)
      expect(await notifications.findOne({ _id: mine.unread._id })).toBeNull()
      expect(await notifications.findOne({ _id: others._id })).not.toBeNull()
      // Already gone: nothing to do.
      const again = await intervenant({ method: 'DELETE', url: '/api/notifications', payload: [hex(mine.unread._id)] })
      expect(again.statusCode).toBe(204)
    })

    it('400 without ids', async () => {
      const response = await saisie({ method: 'DELETE', url: '/api/notifications', payload: [] })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({ message: 'no ids provided in the body' })
    })
  })
})
