import { Box, Card, CardContent, Stack, Typography } from '@mui/material'
import LanguagePicker from '@src/components/Layout/LanguagePicker'
import ThemeModePicker from '@src/components/Layout/ThemeModePicker'
import Wordmark from '@src/components/Layout/Wordmark'
import { useAuth } from '@src/contexts/auth-context'
import { useTranslation } from 'react-i18next'
import { dashboardPaths } from '@src/containers/Dashboard/dashboard-paths'
import { Navigate, useLocation, type Location } from 'react-router'
import LoginForm from './components/LoginForm'

const LoginPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()
  const location = useLocation()

  // Here rather than after `login()` in the form: the session update renders before a navigation started there.
  if (user) {
    const from = (location.state as { from?: Location } | null)?.from?.pathname ?? dashboardPaths.home()
    return <Navigate to={from} replace />
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Stack direction="row" spacing={1} sx={{ position: 'fixed', top: 16, right: 16 }}>
        <LanguagePicker />
        <ThemeModePicker />
      </Stack>
      <Stack spacing={3} sx={{ width: '100%', maxWidth: 420, alignItems: 'center' }}>
        <Wordmark />
        <Card sx={{ width: '100%' }}>
          <CardContent sx={{ p: 3 }}>
            <Stack spacing={3}>
              <Stack spacing={0.5}>
                <Typography variant="h1">{t('login.title')}</Typography>
                <Typography color="text.secondary">{t('login.subtitle')}</Typography>
              </Stack>
              <LoginForm />
              <Typography variant="body2" color="text.secondary">
                {t('login.mockHint')}
              </Typography>
            </Stack>
          </CardContent>
        </Card>
      </Stack>
    </Box>
  )
}

export default LoginPage
