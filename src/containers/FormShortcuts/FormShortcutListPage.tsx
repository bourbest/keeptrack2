import PageContainer from '@src/components/Layout/PageContainer'
import { useTranslation } from 'react-i18next'

const FormShortcutListPage = () => {
  const { t } = useTranslation()

  return <PageContainer title={t('menus.formShortcuts')} subtitle={t('common.comingSoon')} />
}

export default FormShortcutListPage
