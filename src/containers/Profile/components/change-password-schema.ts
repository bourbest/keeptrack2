import type { ValidationMessage } from '@src/i18n/yup-locale'
import * as yup from 'yup'

// The old rules (`modules/my-account/schema.js`): all three required, the confirmation equal to the new password. No
// strength rule (a server concern, see backend.md).

const PASSWORD_MISMATCH = { key: 'validation.passwordMismatch' } satisfies ValidationMessage

export const changePasswordSchema = yup.object({
  oldPassword: yup.string().required().default(''),
  newPassword: yup.string().required().default(''),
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
