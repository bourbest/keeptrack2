import { useChangePassword } from '@src/api/auth-api'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import FieldGrid, { FULL_ROW } from '@src/components/Form/FieldGrid'
import FormContainer from '@src/components/Form/FormContainer'
import FormSection from '@src/components/Form/FormSection'
import { useDependentValidation } from '@src/components/Form/useDependentValidation'
import type { UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { changePasswordSchema, type ChangePasswordSchemaType } from './change-password-schema'

const PasswordFields = ({ form }: { form: UseFormReturn<ChangePasswordSchemaType> }) => {
  const { t } = useTranslation()
  useDependentValidation(form, 'newPassword', 'confirmPassword')

  return (
    <FormSection>
      <FieldGrid>
        <ControlledTextField
          control={form.control}
          name="oldPassword"
          type="password"
          autoComplete="current-password"
          label={t('profile.password.oldPassword')}
          required
          sx={FULL_ROW}
        />
        <ControlledTextField
          control={form.control}
          name="newPassword"
          type="password"
          autoComplete="new-password"
          label={t('profile.password.newPassword')}
          required
        />
        <ControlledTextField
          control={form.control}
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          label={t('profile.password.confirmPassword')}
          required
        />
      </FieldGrid>
    </FormSection>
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
