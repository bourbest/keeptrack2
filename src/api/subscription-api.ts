import type { Subscription } from '@src/types/subscription'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toDate, toItems, type DtoRecord, type PageDto } from './dto'
import { http } from './http'
import { clientQueryKeys, subscriptionQueryKeys } from './query-keys'

interface SubscriptionDto extends DtoRecord {
  id: string
  clientId: string
  userId: string
  fromDate: string
  createdOn: string
}

const toSubscription = (dto: SubscriptionDto): Subscription => ({
  id: dto.id,
  clientId: dto.clientId,
  userId: dto.userId,
  fromDate: toDate(dto.fromDate),
  createdOn: toDate(dto.createdOn),
})

/** The signed-in user's subscription to the client (the server filters by user), null when not following. */
export const useGetClientSubscription = (clientId: string) =>
  useQuery({
    queryKey: subscriptionQueryKeys.byClient(clientId),
    queryFn: async ({ signal }) =>
      toItems(
        await http.get<PageDto<SubscriptionDto>>('/client-feed-subscriptions', { query: { clientId }, signal }),
        toSubscription,
      )[0] ?? null,
  })

/** `userId`: the signed-in user; the old server takes it from the body. */
export const useSubscribeToClient = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ clientId, userId }: { clientId: string; userId: string }) =>
      toSubscription(
        await http.post<SubscriptionDto>('/client-feed-subscriptions', {
          clientId,
          userId,
          fromDate: new Date().toISOString(),
        }),
      ),
    meta: { success: 'subscriptions.subscribed' },
    onSuccess: async (subscription) => {
      queryClient.setQueryData(subscriptionQueryKeys.byClient(subscription.clientId), subscription)
      await queryClient.invalidateQueries({ queryKey: clientQueryKeys.mine() })
    },
  })
}

export const useUnsubscribeFromClient = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (subscription: Subscription) => http.delete('/client-feed-subscriptions', [subscription.id]),
    meta: { success: 'subscriptions.unsubscribed' },
    onSuccess: async (_data, { clientId }) => {
      queryClient.setQueryData(subscriptionQueryKeys.byClient(clientId), null)
      await queryClient.invalidateQueries({ queryKey: clientQueryKeys.mine() })
    },
  })
}
