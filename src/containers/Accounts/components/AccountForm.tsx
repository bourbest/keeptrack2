import { Skeleton, Stack, Typography } from '@mui/material'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import ControlledCheckboxList from '@src/components/Form/ControlledCheckboxList'
import ControlledSelect from '@src/components/Form/ControlledSelect'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import FieldGrid from '@src/components/Form/FieldGrid'
import FormSection from '@src/components/Form/FormSection'
import FormContainer from '@src/components/Form/FormContainer'
import { useAuth } from '@src/contexts/auth-context'
import type { Account } from '@src/types/account'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { EDITABLE_PERMISSIONS } from '../account-rules'
import { getAccountSchema, type AccountSchemaType } from './account-schema'
import { useOrganismRoleOptions, usePermissionOptions, useSubmitAccount } from './AccountForm-hooks'
import AccountPasswordFields from './AccountPasswordFields'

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
      {(form) => (
        <Stack spacing={3}>
          <FormSection title={t('accounts.edit.identity')}>
            <FieldGrid>
              <ControlledTextField
                control={form.control}
                name="username"
                label={t('accounts.username')}
                required={isNew}
                autoComplete="off"
                helperText={isNew ? undefined : t('accounts.edit.usernameFixed')}
                slotProps={{ input: { readOnly: !isNew } }}
              />
              <ControlledSelect
                control={form.control}
                name="organismRole"
                label={t('accounts.organismRole')}
                options={roleOptions}
                required
              />
              <ControlledTextField control={form.control} name="firstName" label={t('accounts.firstName')} required />
              <ControlledTextField control={form.control} name="lastName" label={t('accounts.lastName')} required />
            </FieldGrid>
          </FormSection>

          <AccountPasswordFields form={form} isNew={isNew} />

          <FormSection>
            <ControlledCheckboxList
              control={form.control}
              name="permissions"
              label={<Typography variant="h2">{t('accounts.permissions')}</Typography>}
              options={permissionOptions}
              helperText={t('accounts.edit.permissionsHelp')}
            />
          </FormSection>
        </Stack>
      )}
    </FormContainer>
  )
}

export default AccountForm
