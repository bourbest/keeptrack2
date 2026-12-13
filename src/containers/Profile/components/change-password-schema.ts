import { MIN_PASSWORD_LENGTH } from '@keeptrack/shared/passwords'
import type { ValidationMessage } from '@src/i18n/yup-locale'
import * as yup from 'yup'

// The old rules (`modules/my-account/schema.js`): all three required, the confirmation equal to the new password; added:
// the new password's minimum length (the server's rule).

const PASSWORD_MISMATCH = { key: 'validation.passwordMismatch' } satisfies ValidationMessage
const PASSWORD_TOO_SHORT = {
  key: 'validation.minLength',
  values: { min: MIN_PASSWORD_LENGTH },
} satisfies ValidationMessage

export const changePasswordSchema = yup.object({
  oldPassword: yup.string().required().default(''),
  newPassword: yup
    .string()
    .required()
    .default('')
    // Empty: `required` only.
    .test('min', PASSWORD_TOO_SHORT, (value) => !value || value.length >= MIN_PASSWORD_LENGTH),
  confirmPassword: yup
    .string()
    .required()
    .default('')
    .test('equal', PASSWORD_MISMATCH, function (value) {
      const { newPassword } = this.parent as { newPassword: string }
      return !newPassword || !value || value === newPassword
    }),
})

export type ChangePasswordSchemaType = yup.InferType<typeof changePasswordSchema>
