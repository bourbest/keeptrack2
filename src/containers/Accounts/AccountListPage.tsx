import PageContainer from '@src/components/Layout/PageContainer'
import { useTranslation } from 'react-i18next'

const AccountListPage = () => {
  const { t } = useTranslation()

  return <PageContainer title={t('menus.accounts')} subtitle={t('common.comingSoon')} />
}

export default AccountListPage
