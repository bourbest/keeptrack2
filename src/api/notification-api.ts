import { EVOLUTIVE_NOTE_FORM_ID } from '@src/types/form-template'
import type { Notification, NotificationCounts, NotificationSubject, NotificationType } from '@src/types/notification'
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

const increment = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1)

/** Badge counts: per client (dashboard), per client and tab, and per document / file / link (client file). */
export const countNotifications = (notifications: readonly Notification[]): NotificationCounts => {
  const byClient = new Map<string, number>()
  const byClientSubject = new Map<string, Record<NotificationSubject, number>>()
  const byTarget = new Map<string, number>()
  for (const { clientId, subject, targetId } of notifications) {
    increment(byClient, clientId)
    increment(byTarget, targetId)
    const subjects = byClientSubject.get(clientId) ?? { ...NO_SUBJECT }
    subjects[subject]++
    byClientSubject.set(clientId, subjects)
  }
  return { total: notifications.length, byClient, byClientSubject, byTarget }
}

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
