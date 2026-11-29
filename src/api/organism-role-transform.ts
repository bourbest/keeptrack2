import type { OrganismRole } from '@src/types/organism-role'
import type { PageDto } from './dto'

export interface ListOptionDto {
  id: number
  value: string
  listId: string
  name: string
}

/** The organism's roles among the old server's option lists (its `AppRole` list is dead data). */
export const toOrganismRoles = ({ entities }: PageDto<ListOptionDto>): OrganismRole[] =>
  entities
    .filter((option) => option.listId === 'OrganismRole')
    .map((option) => ({ code: option.value, name: option.name }))
