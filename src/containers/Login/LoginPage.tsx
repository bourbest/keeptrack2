import { Caption, LanguagePicker, PageTitle, Subtitle, ThemeModePicker } from '@ds/ui'
import { Box, Card, CardContent, Stack } from '@mui/material'
import LoginForm from './components/LoginForm'
import { useAuth } from '@src/contexts/auth-context'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'

const LoginPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()

  if (user) return <Navigate to="/" replace />

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2, bgcolor: 'background.default' }}>
      <Stack direction="row" spacing={1} sx={{ position: 'fixed', top: 16, right: 16 }}>
        <LanguagePicker />
        <ThemeModePicker />
      </Stack>
      <Card sx={{ width: '100%', maxWidth: 420 }}>
        <CardContent>
          <Stack spacing={3}>
            <Stack spacing={0.5}>
              <PageTitle>{t('login.title')}</PageTitle>
              <Subtitle>{t('login.subtitle')}</Subtitle>
            </Stack>
            <LoginForm />
            <Caption>{t('login.mockHint')}</Caption>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  )
}

export default LoginPage
