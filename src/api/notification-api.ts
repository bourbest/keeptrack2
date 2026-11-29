import type { Notification, NotificationSubject } from '@src/types/notification'
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
  type UseQueryResult,
} from '@tanstack/react-query'
import { useCallback, useEffect, useRef } from 'react'
import { toItems, type PageDto } from './dto'
import { http } from './http'
import {
  countNotifications,
  findOrphans,
  newNotificationsOf,
  targetNotificationIds,
  toNotification,
  type NotificationDto,
} from './notification-transform'
import {
  clientLinkQueryKeys,
  clientQueryKeys,
  documentQueryKeys,
  notificationQueryKeys,
  uploadedFileQueryKeys,
} from './query-keys'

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
  const stale = new Map<string, QueryKey>()
  const add = (queryKey: QueryKey) => stale.set(JSON.stringify(queryKey), queryKey)
  for (const { notification, isNewClient } of newNotificationsOf(previous, notifications)) {
    const { subject, clientId, targetId } = notification
    if (isNewClient) add(clientQueryKeys.mine())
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
      const notifications = queryClient.getQueryData<Notification[]>(notificationQueryKeys.unread())
      const notificationIds = notifications && targetNotificationIds(notifications, targetId)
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
  const joinedIds = targetId && notifications ? targetNotificationIds(notifications, targetId).join(',') : ''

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
