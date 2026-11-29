import type { ClientLink } from '@src/types/client-link'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toClientLink, type ClientLinkDto } from './client-link-transform'
import { http } from './http'
import { clientLinkQueryKeys } from './query-keys'

const invalidateLinks = (queryClient: QueryClient, clientIds: string[]) =>
  Promise.all(
    [...new Set(clientIds)].map((clientId) =>
      queryClient.invalidateQueries({ queryKey: clientLinkQueryKeys.byClient(clientId) }),
    ),
  )

export const useGetClientLinks = (clientId: string) =>
  useQuery({
    queryKey: clientLinkQueryKeys.byClient(clientId),
    queryFn: async ({ signal }) =>
      (await http.get<ClientLinkDto[]>(`/client-files/${clientId}/client-links`, { signal })).map((dto) =>
        toClientLink(clientId, dto),
      ),
  })

export const useCreateClientLink = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ clientId, otherClientId }: { clientId: string; otherClientId: string }) =>
      http.post(`/client-files/${clientId}/client-links`, { clientId1: clientId, clientId2: otherClientId }),
    meta: { inlineError: true },
    onSuccess: (_data, { clientId, otherClientId }) => invalidateLinks(queryClient, [clientId, otherClientId]),
  })
}

export const useDeleteClientLinks = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (links: ClientLink[]) =>
      http.delete(
        `/client-files/${links[0].clientId}/client-links`,
        links.map((link) => link.id),
      ),
    meta: { success: 'clientLinks.deleted' },
    onSuccess: (_data, links) =>
      invalidateLinks(
        queryClient,
        links.flatMap((link) => [link.clientId, link.otherClientId]),
      ),
  })
}
