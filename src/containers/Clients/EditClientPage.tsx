import PageContainer from '@src/components/Layout/PageContainer'
import { useTranslation } from 'react-i18next'

const EditClientPage = () => {
  const { t } = useTranslation()

  return <PageContainer title={t('menus.clients')} subtitle={t('common.comingSoon')} />
}

export default EditClientPage
