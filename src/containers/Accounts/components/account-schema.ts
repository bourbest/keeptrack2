import type { Permission } from '@keeptrack/shared/roles'
import type { ValidationMessage } from '@src/i18n/yup-locale'
import * as yup from 'yup'

// The old server's rules (`modules/accounts/schema.js`): the password is required on creation only; once typed, its
// confirmation is required and equal. No strength rule (a server concern, see backend.md).

const PASSWORD_MISMATCH = { key: 'validation.passwordMismatch' } satisfies ValidationMessage

const requiredText = () => yup.string().trim().required().default('')

/** `isNew`: creation (password required) or edit (password only to change it). Memoize the result. */
export const getAccountSchema = (isNew: boolean) =>
  yup.object({
    username: requiredText(),
    firstName: requiredText(),
    lastName: requiredText(),
    organismRole: requiredText(),
    password: isNew ? yup.string().required().default('') : yup.string().default(''),
    confirmPassword: yup
      .string()
      .default('')
      .when('password', ([password]: string[], schema) => (password ? schema.required() : schema))
      .test({
        message: PASSWORD_MISMATCH,
        test(value) {
          const { password } = this.parent as { password: string }
          return !password || !value || value === password
        },
      }),
    permissions: yup.array(yup.mixed<Permission>().required()).required().default([]),
  })

export type AccountSchemaType = yup.InferType<ReturnType<typeof getAccountSchema>>
