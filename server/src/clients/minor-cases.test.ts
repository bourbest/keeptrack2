import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { ObjectId } from 'mongodb'
import { beforeEach, describe, expect, it } from 'vitest'
import { type Inject, signIn } from '../testing/accounts'
import {
  DUPLICATE_NOTIFICATION_IDS,
  MISSING_LINK_NOTIFICATION_ID,
  MISSING_NOTE_NOTIFICATION_ID,
  NOTE_SHORTCUT_ID,
  VOLUME_ARCHIVED_DRAFT_ID,
  VOLUME_CLIENT_ID,
  VOLUME_DUPLICATED_ID,
  VOLUME_MEETING_COUNT,
  VOLUME_NOTE_COUNT,
  VOLUME_SUBSCRIPTION_ID,
} from '../testing/seed/minor-cases'
import { createSeed, loadSeed, type SeedDocuments } from '../testing/seed/seed'
import { setupTestApp } from '../testing/test-app'

// The seed's minor cases and volume (doc/plan/step-15.md, 15.7) through the routes: a client file of 60 documents with
// an archived draft, a subscription whose `fromDate` precedes its creation, duplicated notifications and notifications
// of missing targets, a shortcut to the evolution note; and the deletion of that client file.

const NOW = new Date('2026-10-25T12:00:00.000Z')

interface Page<T> {
  totalCount: number
  entities: T[]
}

describe('minor cases and volume', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  let seed: SeedDocuments
  let admin: Inject

  beforeEach(async () => {
    seed ??= await createSeed(NOW)
    await loadSeed(app().collections, seed)
    admin = await signIn(app(), 'admin')
  })

  const get = async <T>(url: string) => {
    const response = await admin({ method: 'GET', url })
    expect(response.statusCode, url).toBe(200)
    return response.json<T>()
  }
  const volumeNotifications = async () =>
    (await get<Page<{ id: string; clientId: string }>>('/api/notifications?isRead=false')).entities.filter(
      ({ clientId }) => clientId === VOLUME_CLIENT_ID,
    )

  it('sends every document of the file at once, without a limit, but the archived draft', async () => {
    const { totalCount, entities } = await get<Page<{ id: string; formId: string }>>(
      `/api/client-documents?clientId=${VOLUME_CLIENT_ID}`,
    )

    expect(totalCount).toBe(VOLUME_NOTE_COUNT + VOLUME_MEETING_COUNT)
    expect(entities).toHaveLength(60)
    expect(entities.filter(({ formId }) => formId === EVOLUTIVE_NOTE_FORM_ID)).toHaveLength(VOLUME_NOTE_COUNT)
    expect(entities.map(({ id }) => id)).not.toContain(VOLUME_ARCHIVED_DRAFT_ID)
  })

  it('leaves the archived draft out of its author’s drafts', async () => {
    const drafts = await get<{ id: string }[]>('/api/client-documents/my-incomplete/list')

    expect(drafts.length).toBeGreaterThan(0)
    expect(drafts.map(({ id }) => id)).not.toContain(VOLUME_ARCHIVED_DRAFT_ID)
  })

  it('sends a document modified after its creation with both dates as stored', async () => {
    const stored = seed.clientDocuments.find(
      ({ clientId, createdOn, modifiedOn }) => String(clientId) === VOLUME_CLIENT_ID && modifiedOn > createdOn,
    )!

    const document = await get<{ createdOn: string; modifiedOn: string }>(
      `/api/client-documents/${stored._id.toHexString()}`,
    )

    expect(document).toMatchObject({
      createdOn: stored.createdOn.toISOString(),
      modifiedOn: stored.modifiedOn.toISOString(),
    })
  })

  it('lists the subscription whose fromDate precedes its creation, and its file among the followed ones', async () => {
    const { entities } = await get<Page<{ id: string; fromDate: string; createdOn: string }>>(
      `/api/client-feed-subscriptions?clientId=${VOLUME_CLIENT_ID}`,
    )
    const followed = await get<{ id: string }[]>('/api/my-clients')

    expect(entities).toHaveLength(1)
    expect(entities[0].id).toBe(VOLUME_SUBSCRIPTION_ID)
    expect(new Date(entities[0].fromDate).getTime()).toBeLessThan(new Date(entities[0].createdOn).getTime())
    expect(followed.map(({ id }) => id)).toContain(VOLUME_CLIENT_ID)
  })

  it('sends the duplicated notifications and those of missing targets as stored', async () => {
    const ids = (await volumeNotifications()).map(({ id }) => id)

    expect(ids.toSorted()).toEqual(
      [...DUPLICATE_NOTIFICATION_IDS, MISSING_NOTE_NOTIFICATION_ID, MISSING_LINK_NOTIFICATION_ID].toSorted(),
    )
  })

  it('reads both duplicated notifications at once, as the front marks a target as read', async () => {
    const response = await admin({ method: 'DELETE', url: '/api/notifications', payload: DUPLICATE_NOTIFICATION_IDS })

    expect(response.statusCode).toBe(204)
    expect((await volumeNotifications()).map(({ id }) => id).toSorted()).toEqual(
      [MISSING_NOTE_NOTIFICATION_ID, MISSING_LINK_NOTIFICATION_ID].toSorted(),
    )
  })

  it('lists the shortcut to the evolution note', async () => {
    const { entities: shortcuts } = await get<Page<{ id: string; formTemplateId: string }>>('/api/form-shortcuts')

    expect(shortcuts).toContainEqual(
      expect.objectContaining({ id: NOTE_SHORTCUT_ID, formTemplateId: EVOLUTIVE_NOTE_FORM_ID }),
    )
  })

  it('saves an evolution note entered through its shortcut on the chosen file, its followers notified', async () => {
    const camille = await signIn(app(), 'intervenant')

    const response = await camille({
      method: 'POST',
      url: '/api/client-documents',
      payload: {
        formId: EVOLUTIVE_NOTE_FORM_ID,
        clientId: VOLUME_CLIENT_ID,
        status: 'COMPLETE',
        documentDate: '2026-10-24T00:00:00.000Z',
        values: { minutes: '20', note: '<p>Appel de suivi.</p>' },
      },
    })

    expect(response.statusCode).toBe(200)
    const { id } = response.json<{ id: string }>()
    const stored = await app().collections.clientDocuments.findOne({ _id: new ObjectId(id) })
    expect(stored).toMatchObject({ clientId: new ObjectId(VOLUME_CLIENT_ID), status: 'COMPLETE' })
    expect(await app().collections.notifications.countDocuments({ targetId: new ObjectId(id) })).toBe(1)
  })

  it('deletes the file with its 61 documents, its notifications and its subscription, nothing else', async () => {
    const { collections } = app()
    const volumeId = new ObjectId(VOLUME_CLIENT_ID)
    const before = {
      documents: await collections.clientDocuments.countDocuments(),
      notifications: await collections.notifications.countDocuments(),
      subscriptions: await collections.clientFeedSubscriptions.countDocuments(),
    }

    const response = await admin({ method: 'DELETE', url: '/api/client-files', payload: [VOLUME_CLIENT_ID] })

    expect(response.statusCode).toBe(204)
    expect(await collections.clientFiles.countDocuments({ _id: volumeId })).toBe(0)
    expect(await collections.clientDocuments.countDocuments({ clientId: volumeId })).toBe(0)
    expect(await collections.clientDocuments.countDocuments({ _id: new ObjectId(VOLUME_DUPLICATED_ID) })).toBe(0)
    expect(await collections.notifications.countDocuments({ clientId: volumeId })).toBe(0)
    expect(await collections.clientFeedSubscriptions.countDocuments({ clientId: volumeId })).toBe(0)
    expect(await collections.clientDocuments.countDocuments()).toBe(before.documents - 61)
    expect(await collections.notifications.countDocuments()).toBe(before.notifications - 4)
    expect(await collections.clientFeedSubscriptions.countDocuments()).toBe(before.subscriptions - 1)
  })
})
