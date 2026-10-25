import type { OrganismRole } from '@src/types/organism-role'
import { useQuery } from '@tanstack/react-query'
import { toItems, type PageDto } from './dto'
import { http } from './http'
import { organismRoleQueryKeys } from './query-keys'

interface ListOptionDto {
  id: number
  value: string
  listId: string
  name: string
}

/** The organism's roles, from the old server's option lists (its `AppRole` list is dead data). */
export const useGetOrganismRoles = () =>
  useQuery({
    queryKey: organismRoleQueryKeys.all,
    queryFn: async ({ signal }) =>
      toItems(await http.get<PageDto<ListOptionDto>>('/list-options', { signal }), (option) => option)
        .filter((option) => option.listId === 'OrganismRole')
        .map((option): OrganismRole => ({ code: option.value, name: option.name })),
  })
