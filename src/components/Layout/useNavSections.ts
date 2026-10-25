import { House, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

export interface NavSection {
  id: string
  /** Omitted for the first, untitled section. */
  title?: string
  items: NavItem[]
}

const useNavSections = (): NavSection[] => {
  const { t } = useTranslation()

  return useMemo<NavSection[]>(() => [{ id: 'main', items: [{ to: '/', label: t('menus.home'), icon: House }] }], [t])
}

export default useNavSections
