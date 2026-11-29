import { describe, expect, it } from 'vitest'
import { PERMISSIONS, ROLES, isKnownRole, permissionsFromRoles, rolesFromPermissions } from './roles'

describe('permissionsFromRoles', () => {
  it('gives each role its permissions', () => {
    expect(permissionsFromRoles([ROLES.access])).toEqual(['clientFiles.access', 'clientFiles.purge'])
    expect(permissionsFromRoles([ROLES.readContent])).toEqual(['clientFiles.readContent'])
    expect(permissionsFromRoles([ROLES.forms])).toEqual(['formTemplates.manage'])
    expect(permissionsFromRoles([ROLES.reports])).toEqual(['reports.generate'])
    expect(permissionsFromRoles([ROLES.accounts])).toEqual(['accounts.manage'])
  })

  it('merges without duplicates and ignores unknown roles', () => {
    expect(permissionsFromRoles([ROLES.forms, 'other', ROLES.forms])).toEqual(['formTemplates.manage'])
    expect(permissionsFromRoles(['other'])).toEqual([])
    expect(permissionsFromRoles([])).toEqual([])
  })

  it('covers every permission through the roles', () => {
    const all = permissionsFromRoles(Object.values(ROLES))
    expect([...all].sort()).toEqual([...PERMISSIONS].sort())
  })
})

describe('rolesFromPermissions', () => {
  it('gives each permission its role', () => {
    expect(rolesFromPermissions(['clientFiles.access'])).toEqual([ROLES.access])
    expect(rolesFromPermissions(['clientFiles.readContent'])).toEqual([ROLES.readContent])
    expect(rolesFromPermissions(['formTemplates.manage'])).toEqual([ROLES.forms])
    expect(rolesFromPermissions(['reports.generate'])).toEqual([ROLES.reports])
    expect(rolesFromPermissions(['accounts.manage'])).toEqual([ROLES.accounts])
  })

  it('gives the purge no role of its own', () => {
    expect(rolesFromPermissions(['clientFiles.purge'])).toEqual([])
  })

  it('keeps the other roles and removes duplicates', () => {
    expect(rolesFromPermissions(['accounts.manage', 'accounts.manage'], ['legacy', ROLES.accounts])).toEqual([
      ROLES.accounts,
      'legacy',
    ])
    expect(rolesFromPermissions([], ['legacy'])).toEqual(['legacy'])
  })

  it('round-trips the roles', () => {
    const roles = Object.values(ROLES)
    expect(rolesFromPermissions(permissionsFromRoles(roles)).sort()).toEqual([...roles].sort())
  })
})

describe('isKnownRole', () => {
  it('knows the stored roles only', () => {
    for (const role of Object.values(ROLES)) expect(isKnownRole(role)).toBe(true)
    expect(isKnownRole('other')).toBe(false)
  })
})
