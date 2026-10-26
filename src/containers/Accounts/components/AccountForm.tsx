import { Grid, Paper, Skeleton, Stack, Typography } from '@mui/material'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import ControlledCheckboxList from '@src/components/Form/ControlledCheckboxList'
import ControlledSelect from '@src/components/Form/ControlledSelect'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import FormContainer from '@src/components/Form/FormContainer'
import { useAuth } from '@src/contexts/auth-context'
import type { Account } from '@src/types/account'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { EDITABLE_PERMISSIONS } from '../account-rules'
import { getAccountSchema, type AccountSchemaType } from './account-schema'
import { useOrganismRoleOptions, usePermissionOptions, useSubmitAccount } from './AccountForm-hooks'

interface AccountFormProps {
  /** Omitted to create one. */
  account?: Account
  /** Where Cancel and the save go: the calling page (the list, filters included). */
  backPath: string
  backState: unknown
}

const toFormValues = (account: Account): AccountSchemaType => ({
  username: account.username,
  firstName: account.firstName,
  lastName: account.lastName,
  organismRole: account.organismRole ?? '',
  password: '',
  confirmPassword: '',
  // The purge is derived from `clientFiles.access`: not a box of its own.
  permissions: account.permissions.filter((permission) =>
    (EDITABLE_PERMISSIONS as readonly string[]).includes(permission),
  ),
})

/**
 * An account's identity, organism role, password and permissions. The username is fixed once created (the old server
 * ignores it on update); the password changes only when typed.
 */
const AccountForm = ({ account, backPath, backState }: AccountFormProps) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const isNew = !account
  const schema = useMemo(() => getAccountSchema(isNew), [isNew])
  const { options: roleOptions, query: rolesQuery } = useOrganismRoleOptions(account?.organismRole)
  const permissionOptions = usePermissionOptions(account?.id, user?.id ?? '')
  const submit = useSubmitAccount(account)
  const goBack = () => void navigate(backPath, { state: backState })

  if (rolesQuery.error) {
    return <ErrorAlert error={rolesQuery.error} withTitle onRetry={() => void rolesQuery.refetch()} />
  }
  if (!roleOptions) return <Skeleton variant="rounded" height={480} />

  return (
    <FormContainer
      schema={schema}
      defaultValues={account && toFormValues(account)}
      confirmLeave
      stickyActions
      successMessage={isNew ? t('accounts.edit.created') : t('accounts.edit.saved')}
      onCancel={goBack}
      onSubmit={async (values) => {
        await submit(values)
        goBack()
      }}
    >
      {({ control }) => (
        <Stack spacing={3}>
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Typography variant="h2" sx={{ mb: 2 }}>
              {t('accounts.edit.identity')}
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ControlledTextField
                  control={control}
                  name="username"
                  label={t('accounts.username')}
                  required={isNew}
                  fullWidth
                  autoComplete="off"
                  helperText={isNew ? undefined : t('accounts.edit.usernameFixed')}
                  slotProps={{ input: { readOnly: !isNew } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ControlledSelect
                  control={control}
                  name="organismRole"
                  label={t('accounts.organismRole')}
                  options={roleOptions}
                  required
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ControlledTextField
                  control={control}
                  name="firstName"
                  label={t('accounts.firstName')}
                  required
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ControlledTextField
                  control={control}
                  name="lastName"
                  label={t('accounts.lastName')}
                  required
                  fullWidth
                />
              </Grid>
            </Grid>
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Typography variant="h2" sx={{ mb: 2 }}>
              {t('accounts.edit.passwordSection')}
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ControlledTextField
                  control={control}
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
                  control={control}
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

          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <ControlledCheckboxList
              control={control}
              name="permissions"
              label={<Typography variant="h2">{t('accounts.permissions')}</Typography>}
              options={permissionOptions}
              helperText={t('accounts.edit.permissionsHelp')}
            />
          </Paper>
        </Stack>
      )}
    </FormContainer>
  )
}

export default AccountForm
