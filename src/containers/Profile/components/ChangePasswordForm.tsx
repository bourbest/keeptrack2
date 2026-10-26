import { Grid, Paper } from '@mui/material'
import { useChangePassword } from '@src/api/auth-api'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import FormContainer from '@src/components/Form/FormContainer'
import { useDependentValidation } from '@src/components/Form/useDependentValidation'
import type { UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { changePasswordSchema, type ChangePasswordSchemaType } from './change-password-schema'

const PasswordFields = ({ form }: { form: UseFormReturn<ChangePasswordSchemaType> }) => {
  const { t } = useTranslation()
  useDependentValidation(form, 'newPassword', 'confirmPassword')

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Grid container spacing={2}>
        <Grid size={12}>
          <ControlledTextField
            control={form.control}
            name="oldPassword"
            type="password"
            autoComplete="current-password"
            label={t('profile.password.oldPassword')}
            required
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ControlledTextField
            control={form.control}
            name="newPassword"
            type="password"
            autoComplete="new-password"
            label={t('profile.password.newPassword')}
            required
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ControlledTextField
            control={form.control}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            label={t('profile.password.confirmPassword')}
            required
            fullWidth
          />
        </Grid>
      </Grid>
    </Paper>
  )
}

interface ChangePasswordFormProps {
  /** After the change and on Cancel. */
  onDone: () => void
}

/** A wrong current password shows on its field (`useChangePassword`); the session stays valid. */
const ChangePasswordForm = ({ onDone }: ChangePasswordFormProps) => {
  const { mutateAsync: changePassword } = useChangePassword()

  return (
    <FormContainer
      schema={changePasswordSchema}
      onCancel={onDone}
      onSubmit={async ({ oldPassword, newPassword }) => {
        await changePassword({ oldPassword, newPassword })
        onDone()
      }}
    >
      {(form) => <PasswordFields form={form} />}
    </FormContainer>
  )
}

export default ChangePasswordForm
