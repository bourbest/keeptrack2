import { useQuery } from '@tanstack/react-query'
import type { PageDto } from './dto'
import { http } from './http'
import { toOrganismRoles, type ListOptionDto } from './organism-role-transform'
import { organismRoleQueryKeys } from './query-keys'

/** The organism's roles, from the old server's option lists (its `AppRole` list is dead data). */
export const useGetOrganismRoles = () =>
  useQuery({
    queryKey: organismRoleQueryKeys.all,
    queryFn: async ({ signal }) => toOrganismRoles(await http.get<PageDto<ListOptionDto>>('/list-options', { signal })),
  })
