import { Stack } from '@mui/material'
import { usePermissions } from '@src/components/Auth/usePermissions'
import PageContainer from '@src/components/Layout/PageContainer'
import { useTranslation } from 'react-i18next'
import FollowedClients from './components/FollowedClients'
import IncompleteDocuments from './components/IncompleteDocuments'

/** The followed files and their unread changes (for whoever reads files' content), then the user's drafts. */
const DashboardPage = () => {
  const { t } = useTranslation()
  const { hasPermission } = usePermissions()

  return (
    <PageContainer title={t('menus.dashboard')}>
      <Stack spacing={5}>
        {hasPermission('clientFiles.readContent') && <FollowedClients />}
        <IncompleteDocuments />
      </Stack>
    </PageContainer>
  )
}

export default DashboardPage
