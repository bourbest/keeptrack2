import { ControlledTextField, FormContainer, TranslatedError } from '@ds/ui'
import { Stack } from '@mui/material'
import { useAuth } from '@src/contexts/auth-context'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, type Location } from 'react-router-dom'
import { loginSchema } from './login-schema'

const LoginForm = () => {
  const { t } = useTranslation()
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: Location } | null)?.from?.pathname ?? '/'

  return (
    <FormContainer
      mode="create"
      useFormSetup={() => ({ schema: loginSchema })}
      submitLabel={t('login.submit')}
      successMessage={false}
      onSubmit={async ({ username, password }) => {
        const signedIn = await login({ username, password })
        if (!signedIn) throw new TranslatedError('login.invalidCredentials')
        navigate(from, { replace: true })
      }}
    >
      {({ control }) => (
        <Stack spacing={2}>
          <ControlledTextField control={control} name="username" label={t('login.username')} autoFocus />
          <ControlledTextField control={control} name="password" label={t('login.password')} type="password" />
        </Stack>
      )}
    </FormContainer>
  )
}

export default LoginForm
