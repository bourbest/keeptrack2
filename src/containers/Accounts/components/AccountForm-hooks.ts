import { useSaveAccount } from '@src/api/account-api'
import { useGetOrganismRoles } from '@src/api/organism-role-api'
import { useOrganismRoleLabel } from '@src/components/Account/useOrganismRoleLabel'
import type { CheckboxOption } from '@src/components/Form/ControlledCheckboxList'
import type { SelectOption } from '@src/components/Form/ControlledSelect'
import { isHttpError } from '@src/errors/http-error'
import { TranslatedError } from '@src/errors/translated-error'
import type { Account } from '@src/types/account'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { EDITABLE_PERMISSIONS, isPermissionLocked } from '../account-rules'
import type { AccountSchemaType } from './account-schema'

/**
 * The organism's roles, labeled in the current language. A code no longer listed (the account's current one) is kept
 * as an option, shown by its code.
 */
export const useOrganismRoleOptions = (currentCode: string | null | undefined) => {
  const query = useGetOrganismRoles()
  const label = useOrganismRoleLabel()
  const roles = query.data
  const options: SelectOption[] | undefined = roles?.map((role) => ({ value: role.code, label: label(role.code) }))
  if (options && currentCode && !roles?.some((role) => role.code === currentCode)) {
    options.push({ value: currentCode, label: currentCode })
  }
  return { options, query }
}

/** The permissions offered, described; the signed-in manager's own `accounts.manage` is locked. */
export const usePermissionOptions = (accountId: string | undefined, currentUserId: string): CheckboxOption[] => {
  const { t } = useTranslation()
  return EDITABLE_PERMISSIONS.map((permission) => ({
    value: permission,
    label: t(`permissions.${permission}.label`),
    description: t(`permissions.${permission}.description`),
    disabledReason: isPermissionLocked(permission, accountId, currentUserId)
      ? t('accounts.edit.selfLocked')
      : undefined,
  }))
}

/** Saves the form's values onto the account (or a new one); a username already taken is told as such. */
export const useSubmitAccount = (account: Account | undefined) => {
  const { mutateAsync: saveAccount } = useSaveAccount()

  return useCallback(
    async ({ username, firstName, lastName, organismRole, password, permissions }: AccountSchemaType) => {
      const fields = { firstName, lastName, organismRole, permissions }
      try {
        return await saveAccount({
          account: account ? { ...account, ...fields } : { ...fields, username, isArchived: false },
          password: password || undefined,
        })
      } catch (error) {
        // The server answers 400 `{ username: 'unique' }`; the old server, a 500 from its unique index (backend.md).
        const errors = isHttpError(error)
          ? (error.data as { errors?: Record<string, unknown> } | undefined)?.errors
          : undefined
        if (errors?.username === 'unique') throw new TranslatedError('accounts.errors.usernameTaken')
        throw error
      }
    },
    [account, saveAccount],
  )
}
