import ControlledTextField from '@src/components/Form/ControlledTextField'
import FormContainer from '@src/components/Form/FormContainer'
import { useAuth } from '@src/contexts/auth-context'
import { useTranslation } from 'react-i18next'
import { loginSchema } from './login-schema'

/** Signing in re-renders `LoginPage`, which redirects. */
const LoginForm = () => {
  const { t } = useTranslation()
  const { login } = useAuth()

  return (
    <FormContainer schema={loginSchema} submitLabel={t('login.submit')} successMessage={false} onSubmit={login}>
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
