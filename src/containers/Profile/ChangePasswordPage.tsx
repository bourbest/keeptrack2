import { Box } from '@mui/material'
import PageContainer from '@src/components/Layout/PageContainer'
import { useBackPath } from '@src/hooks/useBackPath'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { dashboardPaths } from '../Dashboard/dashboard-paths'
import ChangePasswordForm from './components/ChangePasswordForm'

/** Opened from the profile menu, from any page: the change and Cancel go back there. */
const ChangePasswordPage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { backPath, backState } = useBackPath(dashboardPaths.home())

  return (
    <PageContainer title={t('profile.password.title')}>
      <Box sx={{ maxWidth: 720 }}>
        <ChangePasswordForm onDone={() => void navigate(backPath, { state: backState })} />
      </Box>
    </PageContainer>
  )
}

export default ChangePasswordPage
