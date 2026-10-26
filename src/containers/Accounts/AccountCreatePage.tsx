import PageContainer from '@src/components/Layout/PageContainer'
import { useBackPath } from '@src/hooks/useBackPath'
import { useTranslation } from 'react-i18next'
import { accountPaths } from './account-paths'
import AccountForm from './components/AccountForm'

const AccountCreatePage = () => {
  const { t } = useTranslation()
  const { backPath, backState } = useBackPath(accountPaths.list())

  return (
    <PageContainer title={t('accounts.edit.createTitle')}>
      <AccountForm backPath={backPath} backState={backState} />
    </PageContainer>
  )
}

export default AccountCreatePage
