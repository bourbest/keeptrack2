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

/** Unread notifications counted per client and per subject / target, for badges. */
export interface NotificationCounts {
  total: number
  byClient: ReadonlyMap<string, number>
  byClientSubject: ReadonlyMap<string, Readonly<Record<NotificationSubject, number>>>
  byTarget: ReadonlyMap<string, number>
}
