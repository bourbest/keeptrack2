import { describe, expect, it } from 'vitest'
import { toOrganismRoles } from './organism-role-transform'

describe('organism role conversion', () => {
  it('keeps the organism roles among the option lists', () => {
    const roles = toOrganismRoles({
      totalCount: 3,
      entities: [
        { id: 1, value: 'ADMIN', listId: 'AppRole', name: 'Administrator' },
        { id: 2, value: 'DOCTOR', listId: 'OrganismRole', name: 'Doctor' },
        { id: 3, value: 'NURSE', listId: 'OrganismRole', name: 'Nurse' },
      ],
    })
    expect(roles).toEqual([
      { code: 'DOCTOR', name: 'Doctor' },
      { code: 'NURSE', name: 'Nurse' },
    ])
  })
})
