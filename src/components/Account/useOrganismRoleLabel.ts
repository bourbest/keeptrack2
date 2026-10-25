import { useGetOrganismRoles } from '@src/api/organism-role-api'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

// i18next splits keys on '.': `ADJ.ADM` is looked up as `ADJ_ADM`.
const toKey = (code: string) => code.replaceAll('.', '_')

/**
 * Label of an organism role code: its translation (`enum.organismRole.<code>`), else the name stored in the database,
 * else the code itself (an author role no longer listed).
 */
export const useOrganismRoleLabel = () => {
  const { t } = useTranslation()
  const { data: roles } = useGetOrganismRoles()

  return useCallback(
    (code: string | null) => {
      if (!code) return ''
      const fallback = roles?.find((role) => role.code === code)?.name ?? code
      return t(`enum.organismRole.${toKey(code)}`, { defaultValue: fallback })
    },
    [roles, t],
  )
}
