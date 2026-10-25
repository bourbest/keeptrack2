import { TranslatedError } from '@src/components/Error/TranslatedError'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import FormContainer from '@src/components/Form/FormContainer'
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
      schema={loginSchema}
      defaultValues={{ username: '', password: '' }}
      submitLabel={t('login.submit')}
      successMessage={false}
      onSubmit={async ({ username, password }) => {
        const signedIn = await login({ username, password })
        if (!signedIn) throw new TranslatedError('login.invalidCredentials')
        void navigate(from, { replace: true })
      }}
    >
      {({ control }) => (
        <>
          <ControlledTextField control={control} name="username" label={t('login.username')} autoFocus />
          <ControlledTextField control={control} name="password" label={t('login.password')} type="password" />
        </>
      )}
    </FormContainer>
  )
}

export default LoginForm
