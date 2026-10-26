import ControlledTextField from '@src/components/Form/ControlledTextField'
import FieldGrid from '@src/components/Form/FieldGrid'
import FormSection from '@src/components/Form/FormSection'
import { useDependentValidation } from '@src/components/Form/useDependentValidation'
import type { UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import type { AccountSchemaType } from './account-schema'

interface AccountPasswordFieldsProps {
  form: UseFormReturn<AccountSchemaType>
  isNew: boolean
}

/** The password and its confirmation; the confirmation's rule follows the password as it is typed or emptied. */
const AccountPasswordFields = ({ form, isNew }: AccountPasswordFieldsProps) => {
  const { t } = useTranslation()
  // Emptying the password clears "required", typing it again shows "do not match".
  useDependentValidation(form, 'password', 'confirmPassword')

  return (
    <FormSection title={t('accounts.edit.passwordSection')}>
      <FieldGrid>
        <ControlledTextField
          control={form.control}
          name="password"
          type="password"
          autoComplete="new-password"
          label={t('accounts.password')}
          required={isNew}
          helperText={isNew ? undefined : t('accounts.passwordHelp')}
        />
        <ControlledTextField
          control={form.control}
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          label={t('accounts.confirmPassword')}
          required={isNew}
        />
      </FieldGrid>
    </FormSection>
  )
}

export default AccountPasswordFields
