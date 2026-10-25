import PageContainer from '@src/components/Layout/PageContainer'
import { useTranslation } from 'react-i18next'

const ChangePasswordPage = () => {
  const { t } = useTranslation()

  return <PageContainer title={t('menus.changePassword')} subtitle={t('common.comingSoon')} />
}

export default ChangePasswordPage
