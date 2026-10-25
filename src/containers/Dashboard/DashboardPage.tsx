import PageContainer from '@src/components/Layout/PageContainer'
import { useTranslation } from 'react-i18next'

const DashboardPage = () => {
  const { t } = useTranslation()

  return <PageContainer title={t('menus.dashboard')} subtitle={t('common.comingSoon')} />
}

export default DashboardPage
