import { EVOLUTIVE_NOTE_FORM_ID } from '@src/types/form-template'
import type {
  Notification,
  NotificationCategory,
  NotificationCounts,
  NotificationSubject,
  NotificationType,
  TargetNotifications,
} from '@src/types/notification'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toDate, toItems, type DtoRecord, type PageDto } from './dto'
import { http } from './http'
import { notificationQueryKeys } from './query-keys'

interface NotificationDto extends DtoRecord {
  id: string
  type: string
  clientId: string
  formId?: string | null
  targetId: string
  createdOn: string
}

const TYPES: Record<string, NotificationType> = {
  CLIENT_DOCUMENT_CREATED: 'documentCreated',
  CLIENT_DOCUMENT_MODIFIED: 'documentModified',
  CLIENT_FILE_CREATED: 'fileCreated',
  CLIENT_LINK_CREATED: 'linkCreated',
}

const subjectOf = (type: NotificationType, formId: string | null | undefined): NotificationSubject => {
  if (type === 'fileCreated') return 'file'
  if (type === 'linkCreated') return 'link'
  return formId === EVOLUTIVE_NOTE_FORM_ID ? 'note' : 'document'
}

/** Null for a type the server declares but never emits (`CLIENT_ARCHIVED`…). */
export const toNotification = (dto: NotificationDto): Notification | null => {
  const type = TYPES[dto.type] as NotificationType | undefined
  if (!type) return null
  return {
    id: dto.id,
    type,
    subject: subjectOf(type, dto.formId),
    clientId: dto.clientId,
    targetId: dto.targetId,
    createdOn: toDate(dto.createdOn),
  }
}

const NO_SUBJECT: Record<NotificationSubject, number> = { note: 0, document: 0, file: 0, link: 0 }

const NO_CATEGORY: Record<NotificationCategory, number> = {
  newNotes: 0,
  updatedNotes: 0,
  newDocuments: 0,
  updatedDocuments: 0,
  newFiles: 0,
  newLinks: 0,
}

const CATEGORIES: Record<NotificationSubject, Record<TargetNotifications['status'], NotificationCategory>> = {
  note: { created: 'newNotes', modified: 'updatedNotes' },
  document: { created: 'newDocuments', modified: 'updatedDocuments' },
  file: { created: 'newFiles', modified: 'newFiles' },
  link: { created: 'newLinks', modified: 'newLinks' },
}

/**
 * Badge counts by distinct target, a creation taking precedence over modifications: per client (dashboard lines), per
 * client and tab, and per document / file / link (its badge and what to mark as read).
 */
export const countNotifications = (notifications: readonly Notification[]): NotificationCounts => {
  const byTarget = new Map<string, TargetNotifications>()
  // A link notifies both of its ends: the same target may count for two clients.
  const targetsByClient = new Map<string, Map<string, TargetNotifications>>()
  for (const { id, type, subject, clientId, targetId } of notifications) {
    const status = type === 'documentModified' ? 'modified' : 'created'
    const target = byTarget.get(targetId) ?? { subject, status, notificationIds: [] }
    target.notificationIds.push(id)
    if (status === 'created') target.status = 'created'
    byTarget.set(targetId, target)
    const clientTargets = targetsByClient.get(clientId) ?? new Map<string, TargetNotifications>()
    clientTargets.set(targetId, target)
    targetsByClient.set(clientId, clientTargets)
  }

  const byClient = new Map<string, Record<NotificationCategory, number>>()
  const byClientSubject = new Map<string, Record<NotificationSubject, number>>()
  for (const [clientId, targets] of targetsByClient) {
    const categories = { ...NO_CATEGORY }
    const subjects = { ...NO_SUBJECT }
    for (const { subject, status } of targets.values()) {
      categories[CATEGORIES[subject][status]]++
      subjects[subject]++
    }
    byClient.set(clientId, categories)
    byClientSubject.set(clientId, subjects)
  }
  return { byClient, byClientSubject, byTarget }
}

/**
 * The client's notifications about `subjects` whose target is missing from a loaded list (`presentTargetIds`): an
 * archived document, a deleted file or link. They would count forever with no badge to click.
 */
export const findOrphans = (
  notifications: readonly Notification[],
  clientId: string,
  subjects: readonly NotificationSubject[],
  presentTargetIds: ReadonlySet<string>,
) =>
  notifications.filter(
    (notification) =>
      notification.clientId === clientId &&
      subjects.includes(notification.subject) &&
      !presentTargetIds.has(notification.targetId),
  )

const POLL_INTERVAL_MS = 5 * 60_000

const unreadNotificationsQuery = {
  queryKey: notificationQueryKeys.unread(),
  queryFn: async ({ signal }: { signal: AbortSignal }) =>
    toItems(
      await http.get<PageDto<NotificationDto>>('/notifications', { query: { isRead: false }, signal }),
      toNotification,
    ).filter((notification) => notification !== null),
  // Polled, and refreshed when the user comes back to the tab (the global default is off).
  refetchInterval: POLL_INTERVAL_MS,
  refetchOnWindowFocus: true,
} as const

/** The signed-in user's unread notifications, polled every 5 minutes. */
export const useGetUnreadNotifications = () => useQuery(unreadNotificationsQuery)

/** Badge counts of the unread notifications (same query, same polling). */
export const useGetNotificationCounts = () => useQuery({ ...unreadNotificationsQuery, select: countNotifications })

/** Reading deletes them on the server; they leave the cache at once and come back if the call fails. */
export const useMarkNotificationsAsRead = () => {
  const queryClient = useQueryClient()
  const queryKey = notificationQueryKeys.unread()
  return useMutation({
    mutationFn: (notificationIds: string[]) => http.delete('/notifications', notificationIds),
    onMutate: async (notificationIds) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<Notification[]>(queryKey)
      queryClient.setQueryData<Notification[]>(queryKey, (notifications) =>
        notifications?.filter((notification) => !notificationIds.includes(notification.id)),
      )
      return { previous }
    },
    onError: (_error, _notificationIds, context) => queryClient.setQueryData(queryKey, context?.previous),
  })
}
