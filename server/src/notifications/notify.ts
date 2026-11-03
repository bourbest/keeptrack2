import { ObjectId } from 'mongodb'
import type { Collections, NotificationDoc, NotificationType } from '../db/collections'

// The old `createClientNotifications` (api/controllers/notifications/create-notifications.js): one notification per
// follower of the client file, but the author of the change.

export interface ClientEvent {
  type: NotificationType
  /** The client file the event is about: its followers are notified. */
  clientId: ObjectId
  /** The document, file or link created or changed. */
  targetId: ObjectId
  /** The document's template; null for a file or a link (the old server wrote `undefined`, stored as null). */
  formId?: ObjectId | null
}

/**
 * Notifies the followers of `event.clientId` (`ClientFeedSubscription`) but `authorId`, with the old stored fields and
 * types. Called once the target is written; an error is thrown (the old promise had no `catch`: the request hung).
 */
export const notifyFollowers = async (collections: Collections, authorId: ObjectId, event: ClientEvent) => {
  const followers = await collections.clientFeedSubscriptions
    .find({ clientId: event.clientId, userId: { $ne: authorId } }, { projection: { userId: 1 } })
    .toArray()
  if (followers.length === 0) return
  const now = new Date()
  const notifications = followers.map(({ userId }): NotificationDoc => ({
    _id: new ObjectId(),
    type: event.type,
    clientId: event.clientId,
    formId: event.formId ?? null,
    userId,
    targetId: event.targetId,
    isRead: false,
    isArchived: false,
    createdOn: now,
    modifiedOn: now,
  }))
  await collections.notifications.insertMany(notifications)
}

/**
 * Notifications whose target is gone (an archived document, a deleted file or link: backend.md [7]): no badge would
 * ever let their user read them.
 */
export const deleteNotificationsOf = async (collections: Collections, targetIds: readonly ObjectId[]) => {
  if (targetIds.length === 0) return
  await collections.notifications.deleteMany({ targetId: { $in: [...targetIds] } })
}
