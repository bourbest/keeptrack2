import PageContainer from '@src/components/Layout/PageContainer'
import { useTranslation } from 'react-i18next'

const ReportsPage = () => {
  const { t } = useTranslation()

  return <PageContainer title={t('menus.reports')} subtitle={t('common.comingSoon')} />
}

export default ReportsPage
