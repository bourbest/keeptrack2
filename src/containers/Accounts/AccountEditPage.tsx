import { Button, Chip, Skeleton } from '@mui/material'
import { useGetAccount } from '@src/api/account-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import PageContainer from '@src/components/Layout/PageContainer'
import { useBackPath, useFromHere } from '@src/hooks/useBackPath'
import { useRouteParam } from '@src/hooks/useRouteParam'
import { FolderLock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { accountPaths } from './account-paths'
import AccountForm from './components/AccountForm'

/** A 404 replaces the page (`useGetAccount`). The session of the edited account keeps its rights until it signs in. */
const AccountEditPage = () => {
  const { t } = useTranslation()
  const accountId = useRouteParam('accountId')
  const { backPath, backState } = useBackPath(accountPaths.list())
  const fromHere = useFromHere()
  const { data: account, isPending, error, refetch } = useGetAccount(accountId)

  return (
    <PageContainer
      title={account ? t('accounts.edit.title', { name: `${account.firstName} ${account.lastName}` }) : ''}
      subtitle={account?.username}
      actions={
        account && (
          <>
            {account.isArchived && <Chip label={t('accounts.archivedChip')} sx={{ alignSelf: 'center' }} />}
            <Button
              variant="outlined"
              startIcon={<FolderLock size={18} />}
              href={accountPaths.blockedFiles(accountId)}
              state={fromHere}
            >
              {t('blockedFiles.title')}
            </Button>
          </>
        )
      }
    >
      {error && <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />}
      {isPending && <Skeleton variant="rounded" height={480} />}
      {account && <AccountForm account={account} backPath={backPath} backState={backState} />}
    </PageContainer>
  )
}

export default AccountEditPage
