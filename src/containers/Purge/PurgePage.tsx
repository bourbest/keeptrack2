import PageContainer from '@src/components/Layout/PageContainer'
import { useTranslation } from 'react-i18next'

const PurgePage = () => {
  const { t } = useTranslation()

  return <PageContainer title={t('menus.purge')} subtitle={t('common.comingSoon')} />
}

export default PurgePage
