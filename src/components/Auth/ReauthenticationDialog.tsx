import { DialogContent, DialogTitle, Link, Stack, Typography } from '@mui/material'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import FormContainer from '@src/components/Form/FormContainer'
import type { AuthContextValue } from '@src/contexts/auth-context'
import type { User } from '@src/types/user'
import { useTranslation } from 'react-i18next'
import { reauthenticationSchema } from './reauthentication-schema'

interface ReauthenticationDialogProps {
  user: User
  login: AuthContextValue['login']
  /** `true` once signed in again; `false` to sign out. */
  close: (signedIn: boolean) => void
}

/** Locked on the current user: someone else must sign out first, so nothing is saved under another identity. */
const ReauthenticationDialog = ({ user, login, close }: ReauthenticationDialogProps) => {
  const { t } = useTranslation()

  return (
    <>
      <DialogTitle>{t('auth.sessionExpiredTitle')}</DialogTitle>
      {/* MUI zeroes the content top padding after a title, which clips the first field's floating label. */}
      <DialogContent sx={{ '&&': { pt: 1 } }}>
        <Stack spacing={2}>
          <Typography>{t('auth.sessionExpired', { name: user.name })}</Typography>
          <FormContainer
            schema={reauthenticationSchema}
            submitLabel={t('auth.signInAgain')}
            successMessage={false}
            onCancel={() => close(false)}
            onSubmit={async ({ password }) => {
              await login({ username: user.username, password })
              close(true)
            }}
          >
            {({ control }) => (
              <>
                <ControlledTextField
                  control={control}
                  name="password"
                  label={t('login.password')}
                  type="password"
                  autoFocus
                />
                <Typography variant="body2" color="text.secondary">
                  {t('auth.notMe')}{' '}
                  {/* The password keeps the focus: its blur would show "required" above the link, moving it from under
                      the pointer before the click. */}
                  <Link
                    component="button"
                    type="button"
                    variant="body2"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => close(false)}
                  >
                    {t('common.logout')}
                  </Link>
                </Typography>
              </>
            )}
          </FormContainer>
        </Stack>
      </DialogContent>
    </>
  )
}

export default ReauthenticationDialog
