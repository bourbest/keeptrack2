import { type NavSection } from '@ds/ui'
import { Users } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

const useNavSections = (): NavSection[] => {
  const { t } = useTranslation()

  return useMemo<NavSection[]>(() => [{ items: [{ to: '/examples', label: t('menus.examples'), icon: Users }] }], [t])
}

export default useNavSections
