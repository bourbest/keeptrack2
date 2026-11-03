import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { fileContents, newId, nowIso } from './db'
import { notFound, type MockUser } from './kit'
import type { Author, MockDatabase, Stored, StoredClient } from './schema'

// Server-side effects shared by several routes.

export const findOr404 = <T extends Stored>(items: T[], id: string): T => {
  const item = items.find((candidate) => candidate.id === id)
  if (!item) throw notFound()
  return item
}

/** Frozen at creation. */
export const authorOf = (user: MockUser): Author => ({
  ownerId: user.id,
  authorName: `${user.firstName} ${user.lastName}`,
  authorRole: user.organismRole,
})

/** The old server adds the French label of `clientTypeId` to the clients of its lists. */
export const withClientType = (db: MockDatabase, client: StoredClient) => {
  const field = findOr404(db.formTemplates, CLIENT_FORM_ID).fields.find((node) => node.id === 'clientTypeId')
  const choice = (field?.choices as { id: string; labels: { fr: string } }[] | undefined)?.find(
    (c) => c.id === client.clientTypeId,
  )
  return { ...client, clientType: choice?.labels.fr }
}

/** Notifies the client's followers, except the author of the change. */
export const notifyFollowers = (
  db: MockDatabase,
  user: MockUser,
  type: string,
  clientId: string | null,
  targetId: string,
  formId: string | null = null,
) => {
  if (!clientId) return
  const now = nowIso()
  for (const subscription of db.subscriptions) {
    if (subscription.clientId !== clientId || subscription.userId === user.id) continue
    db.notifications.push({
      id: newId(),
      type,
      clientId,
      formId,
      userId: subscription.userId,
      targetId,
      isRead: false,
      isArchived: false,
      createdOn: now,
      modifiedOn: now,
    })
  }
}

/** Everything attached to a client file goes with it. */
export const deleteClients = (db: MockDatabase, clientIds: string[]) => {
  const ids = new Set(clientIds)
  for (const file of db.files) if (ids.has(file.clientId)) fileContents.delete(file.id)
  db.files = db.files.filter((file) => !ids.has(file.clientId))
  db.documents = db.documents.filter((document) => !document.clientId || !ids.has(document.clientId))
  db.notifications = db.notifications.filter((notification) => !ids.has(notification.clientId))
  db.links = db.links.filter((link) => !ids.has(link.clientId1) && !ids.has(link.clientId2))
  db.blockedFiles = db.blockedFiles.filter((blocked) => !ids.has(blocked.clientId))
  db.subscriptions = db.subscriptions.filter((subscription) => !ids.has(subscription.clientId))
  db.clients = db.clients.filter((client) => !ids.has(client.id))
}

/** Files whose last change (file, documents, uploaded files) is older than 7 years. */
export const purgeCandidates = (db: MockDatabase) => {
  const limit = new Date()
  limit.setFullYear(limit.getFullYear() - 7)
  return db.clients.flatMap((client) => {
    const dates = [
      client.modifiedOn,
      ...db.documents.filter((d) => d.clientId === client.id).map((d) => d.modifiedOn),
      ...db.files.filter((f) => f.clientId === client.id).map((f) => f.modifiedOn),
    ]
    const maxModificationDate = dates.reduce((max, date) => (date > max ? date : max))
    if (new Date(maxModificationDate) >= limit) return []
    const { id, firstName, lastName, gender, createdOn, clientTypeId } = client
    return [{ id, maxModificationDate, firstName, lastName, gender, createdOn, clientTypeId }]
  })
}
