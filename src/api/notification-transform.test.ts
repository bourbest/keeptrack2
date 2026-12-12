import { describe, expect, it } from 'vitest'
import type { Notification } from '@src/types/notification'
import {
  countNotifications,
  findOrphans,
  newNotificationsOf,
  targetNotificationIds,
  toNotification,
  type NotificationDto,
} from './notification-transform'

const notification = (overrides: Partial<Notification> & { id: string }): Notification => ({
  type: 'documentCreated',
  subject: 'document',
  clientId: 'c1',
  targetId: 't1',
  createdOn: new Date('2024-03-01T10:00:00.000Z'),
  ...overrides,
})

describe('notification conversion', () => {
  const dto: NotificationDto = {
    id: 'n1',
    type: 'CLIENT_DOCUMENT_CREATED',
    clientId: 'c1',
    targetId: 'd1',
    createdOn: '2024-03-01T10:00:00.000Z',
  }

  it('converts a document notification', () => {
    expect(toNotification(dto)).toEqual({
      id: 'n1',
      type: 'documentCreated',
      subject: 'document',
      clientId: 'c1',
      targetId: 'd1',
      createdOn: new Date('2024-03-01T10:00:00.000Z'),
    })
  })

  it('maps each server type', () => {
    expect(toNotification({ ...dto, type: 'CLIENT_DOCUMENT_MODIFIED' })).toMatchObject({
      type: 'documentModified',
      subject: 'document',
    })
    expect(toNotification({ ...dto, type: 'CLIENT_FILE_CREATED' })).toMatchObject({
      type: 'fileCreated',
      subject: 'file',
    })
    expect(toNotification({ ...dto, type: 'CLIENT_LINK_CREATED' })).toMatchObject({
      type: 'linkCreated',
      subject: 'link',
    })
  })

  it('has no notification for a type the server never emits', () => {
    expect(toNotification({ ...dto, type: 'CLIENT_ARCHIVED' })).toBeNull()
  })
})

describe('notification counts', () => {
  it('counts identical notifications once, and marks them all as read', () => {
    const duplicates = [notification({ id: 'n1' }), notification({ id: 'n2' })]

    const counts = countNotifications(duplicates)

    expect(counts.byClient.get('c1')).toMatchObject({ newDocuments: 1 })
    expect(counts.byClientSubject.get('c1')).toMatchObject({ document: 1 })
    expect(counts.byTarget.get('t1')?.notificationIds).toEqual(['n1', 'n2'])
    expect(targetNotificationIds(duplicates, 't1')).toEqual(['n1', 'n2'])
  })

  it('counts a document by distinct target, a creation taking precedence', () => {
    const counts = countNotifications([
      notification({ id: 'n1', type: 'documentModified', targetId: 'd1' }),
      notification({ id: 'n2', type: 'documentCreated', targetId: 'd1' }),
      notification({ id: 'n3', type: 'documentModified', targetId: 'd2' }),
    ])
    expect(counts.byClient.get('c1')).toEqual({
      newNotes: 0,
      updatedNotes: 0,
      newDocuments: 1,
      updatedDocuments: 1,
      newFiles: 0,
      newLinks: 0,
    })
    expect(counts.byClientSubject.get('c1')).toEqual({ note: 0, document: 2, file: 0, link: 0 })
    expect(counts.byTarget.get('d1')).toEqual({ subject: 'document', status: 'created', notificationIds: ['n1', 'n2'] })
    expect(counts.byTarget.get('d2')).toEqual({ subject: 'document', status: 'modified', notificationIds: ['n3'] })
  })

  it('counts notes apart from documents', () => {
    const counts = countNotifications([
      notification({ id: 'n1', subject: 'note', targetId: 'a' }),
      notification({ id: 'n2', subject: 'note', type: 'documentModified', targetId: 'b' }),
    ])
    expect(counts.byClient.get('c1')).toMatchObject({ newNotes: 1, updatedNotes: 1, newDocuments: 0 })
  })

  it('counts files and links as new whatever the status', () => {
    const counts = countNotifications([
      notification({ id: 'n1', type: 'fileCreated', subject: 'file', targetId: 'f1' }),
      notification({ id: 'n2', type: 'linkCreated', subject: 'link', targetId: 'l1' }),
      notification({ id: 'n3', subject: 'file', type: 'documentModified', targetId: 'f2' }),
      notification({ id: 'n4', subject: 'link', type: 'documentModified', targetId: 'l2' }),
    ])
    expect(counts.byClient.get('c1')).toMatchObject({ newFiles: 2, newLinks: 2, updatedDocuments: 0 })
    expect(counts.byClientSubject.get('c1')).toEqual({ note: 0, document: 0, file: 2, link: 2 })
  })

  it('counts a link target for both of its clients', () => {
    const counts = countNotifications([
      notification({ id: 'n1', type: 'linkCreated', subject: 'link', clientId: 'c1', targetId: 'l1' }),
      notification({ id: 'n2', type: 'linkCreated', subject: 'link', clientId: 'c2', targetId: 'l1' }),
    ])
    expect(counts.byClient.get('c1')?.newLinks).toBe(1)
    expect(counts.byClient.get('c2')?.newLinks).toBe(1)
  })

  it('counts nothing without notifications', () => {
    const counts = countNotifications([])
    expect(counts.byClient.size).toBe(0)
    expect(counts.byTarget.size).toBe(0)
  })
})

describe('orphan notifications', () => {
  const all = [
    notification({ id: 'n1', subject: 'file', targetId: 'f1' }),
    notification({ id: 'n2', subject: 'file', targetId: 'f2' }),
    notification({ id: 'n3', subject: 'link', targetId: 'l1' }),
    notification({ id: 'n4', subject: 'file', targetId: 'f1', clientId: 'c2' }),
  ]

  it('finds the client notifications of the subjects whose target is missing', () => {
    expect(findOrphans(all, 'c1', ['file'], new Set(['f2'])).map((n) => n.id)).toEqual(['n1'])
  })

  it('leaves the other subjects alone', () => {
    expect(findOrphans(all, 'c1', ['file', 'link'], new Set()).map((n) => n.id)).toEqual(['n1', 'n2', 'n3'])
    expect(findOrphans(all, 'c1', ['link'], new Set()).map((n) => n.id)).toEqual(['n3'])
  })
})

describe('new notifications', () => {
  it('lists the notifications the previous list did not have, flagging new clients', () => {
    const previous = [notification({ id: 'n1', clientId: 'c1' })]
    const next = [
      notification({ id: 'n1', clientId: 'c1' }),
      notification({ id: 'n2', clientId: 'c1' }),
      notification({ id: 'n3', clientId: 'c2' }),
    ]
    expect(
      newNotificationsOf(previous, next).map(({ notification: { id }, isNewClient }) => [id, isNewClient]),
    ).toEqual([
      ['n2', false],
      ['n3', true],
    ])
  })

  it('has nothing new when nothing changed', () => {
    const list = [notification({ id: 'n1' })]
    expect(newNotificationsOf(list, list)).toEqual([])
  })
})

describe('target notification ids', () => {
  it('lists the ids of the notifications about a target', () => {
    const list = [
      notification({ id: 'n1', targetId: 'a' }),
      notification({ id: 'n2', targetId: 'b' }),
      notification({ id: 'n3', targetId: 'a' }),
    ]
    expect(targetNotificationIds(list, 'a')).toEqual(['n1', 'n3'])
    expect(targetNotificationIds(list, 'zzz')).toEqual([])
  })
})
