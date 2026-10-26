import { Grid, Paper, Typography } from '@mui/material'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import type { UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import type { AccountSchemaType } from './account-schema'
import { useConfirmationRevalidation } from './AccountForm-hooks'

interface AccountPasswordFieldsProps {
  form: UseFormReturn<AccountSchemaType>
  isNew: boolean
}

/** The password and its confirmation; the confirmation's rule follows the password as it is typed or emptied. */
const AccountPasswordFields = ({ form, isNew }: AccountPasswordFieldsProps) => {
  const { t } = useTranslation()
  useConfirmationRevalidation(form)

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Typography variant="h2" sx={{ mb: 2 }}>
        {t('accounts.edit.passwordSection')}
      </Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ControlledTextField
            control={form.control}
            name="password"
            type="password"
            autoComplete="new-password"
            label={t('accounts.password')}
            required={isNew}
            helperText={isNew ? undefined : t('accounts.passwordHelp')}
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ControlledTextField
            control={form.control}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            label={t('accounts.confirmPassword')}
            required={isNew}
            fullWidth
          />
        </Grid>
      </Grid>
    </Paper>
  )
}

export default AccountPasswordFields
