import { permissionsFromRoles, ROLES } from '@keeptrack/shared/roles'
import { describe, expect, it } from 'vitest'

describe('workspace', () => {
  it('resolves the shared package', () => {
    expect(permissionsFromRoles([ROLES.forms])).toEqual(['formTemplates.manage'])
  })
})
