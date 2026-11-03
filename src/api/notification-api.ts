import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import type {
  Notification,
  NotificationCategory,
  NotificationCounts,
  NotificationSubject,
  NotificationType,
  TargetNotifications,
} from '@src/types/notification'
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
  type UseQueryResult,
} from '@tanstack/react-query'
import { useCallback, useEffect, useRef } from 'react'
import { toDate, toItems, type DtoRecord, type PageDto } from './dto'
import { http } from './http'
import {
  clientLinkQueryKeys,
  clientQueryKeys,
  documentQueryKeys,
  notificationQueryKeys,
  uploadedFileQueryKeys,
} from './query-keys'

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
  queryFn: async ({ signal, client }: { signal: AbortSignal; client: QueryClient }) => {
    const notifications = toItems(
      await http.get<PageDto<NotificationDto>>('/notifications', { query: { isRead: false }, signal }),
      toNotification,
    ).filter((notification) => notification !== null)
    const previous = client.getQueryData<Notification[]>(notificationQueryKeys.unread())
    if (previous) invalidateNotifiedLists(client, previous, notifications)
    return notifications
  },
  // Polled, and refreshed when the user comes back to the tab (the global default is off). Without an observer the
  // polling stops: a page mounted 5 minutes later refreshes them.
  refetchInterval: POLL_INTERVAL_MS,
  staleTime: POLL_INTERVAL_MS,
  refetchOnWindowFocus: true,
} as const

/**
 * Lists are cached forever: a notification the previous answer did not have means its client's list of that subject
 * changed (a new or modified document, a new file or link), and a client never seen before may be newly followed. A
 * modified document is only marked stale: refetching the page that shows it would reset its form.
 */
const invalidateNotifiedLists = (
  client: QueryClient,
  previous: readonly Notification[],
  notifications: readonly Notification[],
) => {
  const knownIds = new Set(previous.map((notification) => notification.id))
  const knownClientIds = new Set(previous.map((notification) => notification.clientId))
  const stale = new Map<string, QueryKey>()
  const add = (queryKey: QueryKey) => stale.set(JSON.stringify(queryKey), queryKey)
  for (const { id, subject, clientId, targetId } of notifications) {
    if (knownIds.has(id)) continue
    if (!knownClientIds.has(clientId)) add(clientQueryKeys.mine())
    if (subject === 'file') add(uploadedFileQueryKeys.byClient(clientId))
    else if (subject === 'link') add(clientLinkQueryKeys.byClient(clientId))
    else {
      add(documentQueryKeys.byClient(clientId))
      void client.invalidateQueries({ queryKey: documentQueryKeys.item(targetId), refetchType: 'none' })
    }
  }
  for (const queryKey of stale.values()) void client.invalidateQueries({ queryKey })
}

/** The signed-in user's unread notifications, polled every 5 minutes. */
export const useGetUnreadNotifications = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({ ...unreadNotificationsQuery, enabled })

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

/** Marks the notifications of a document, file or link as read; nothing to do when it has none. */
export const useMarkTargetAsRead = () => {
  const queryClient = useQueryClient()
  const { mutate } = useMarkNotificationsAsRead()

  return useCallback(
    (targetId: string) => {
      const notificationIds = queryClient
        .getQueryData<Notification[]>(notificationQueryKeys.unread())
        ?.filter((notification) => notification.targetId === targetId)
        .map((notification) => notification.id)
      if (notificationIds?.length) mutate(notificationIds)
    },
    [queryClient, mutate],
  )
}

/**
 * Marks ids as read once each: a failed call puts them back in the cache, it must not loop. The ids come joined (a
 * stable effect dependency).
 */
const useMarkOnce = () => {
  const { mutate } = useMarkNotificationsAsRead()
  const attemptedRef = useRef(new Set<string>())

  return useCallback(
    (joinedIds: string) => {
      const notificationIds = joinedIds.split(',').filter((id) => id && !attemptedRef.current.has(id))
      if (notificationIds.length === 0) return
      for (const id of notificationIds) attemptedRef.current.add(id)
      mutate(notificationIds)
    },
    [mutate],
  )
}

/**
 * Marks a document as read while it is shown: once its notifications are loaded, and again if one arrives meanwhile
 * (not at mount, when they may not be there yet). `targetId` undefined: nothing to do, nothing fetched.
 */
export const useMarkAsReadWhileShown = (targetId: string | undefined) => {
  const { data: notifications } = useGetUnreadNotifications({ enabled: !!targetId })
  const markOnce = useMarkOnce()
  const joinedIds = targetId
    ? (notifications
        ?.filter((notification) => notification.targetId === targetId)
        .map((notification) => notification.id)
        .join(',') ?? '')
    : ''

  useEffect(() => {
    if (joinedIds) markOnce(joinedIds)
  }, [joinedIds, markOnce])
}

/**
 * Marks as read the client's notifications about `subjects` whose target is missing from a loaded list (`list`,
 * filtered by `isShown`): an archived document, a deleted file or link would count forever. Only with a list read
 * after the notifications' last answer, or a target created since the list was read would lose its notification: an
 * older list is refetched first.
 */
export const useClearOrphanNotifications = <T extends { id: string }>(
  clientId: string,
  subjects: readonly NotificationSubject[],
  list: UseQueryResult<T[]>,
  isShown: (item: T) => boolean = () => true,
) => {
  const { data: notifications, dataUpdatedAt: notifiedAt, isFetching: isNotifying } = useGetUnreadNotifications()
  const { data: items, dataUpdatedAt: listedAt, isFetching: isListing, refetch } = list
  const markOnce = useMarkOnce()
  const refetchedForRef = useRef('')
  const orphanIds =
    notifications && items
      ? findOrphans(notifications, clientId, subjects, new Set(items.filter(isShown).map((item) => item.id)))
          .map((notification) => notification.id)
          .join(',')
      : ''

  useEffect(() => {
    if (!orphanIds || isNotifying || isListing) return
    if (listedAt >= notifiedAt) return markOnce(orphanIds)
    if (refetchedForRef.current === orphanIds) return
    refetchedForRef.current = orphanIds
    void refetch()
  }, [orphanIds, isNotifying, isListing, listedAt, notifiedAt, markOnce, refetch])
}
