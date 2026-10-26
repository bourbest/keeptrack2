export const NOTIFICATION_TYPES = ['documentCreated', 'documentModified', 'fileCreated', 'linkCreated'] as const

export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

/** What a notification points at, i.e. which tab of the client file it counts in. */
export type NotificationSubject = 'note' | 'document' | 'file' | 'link'

/** An unread event on a followed client file. Reading it deletes it. */
export interface Notification {
  id: string
  type: NotificationType
  subject: NotificationSubject
  clientId: string
  /** The document, file or link. */
  targetId: string
  createdOn: Date
}

/** The dashboard's lines for a followed client, in display order. */
export const NOTIFICATION_CATEGORIES = [
  'newNotes',
  'updatedNotes',
  'newDocuments',
  'updatedDocuments',
  'newFiles',
  'newLinks',
] as const

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]

/** The unread notifications of one document, file or link. */
export interface TargetNotifications {
  subject: NotificationSubject
  /** `created` as soon as one of them is a creation. */
  status: 'created' | 'modified'
  /** What to mark as read. */
  notificationIds: string[]
}

/** Unread notifications counted by distinct target: a document modified three times counts once. */
export interface NotificationCounts {
  byClient: ReadonlyMap<string, Readonly<Record<NotificationCategory, number>>>
  byClientSubject: ReadonlyMap<string, Readonly<Record<NotificationSubject, number>>>
  byTarget: ReadonlyMap<string, TargetNotifications>
}
