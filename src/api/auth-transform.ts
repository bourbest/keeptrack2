import { permissionsFromRoles } from '@keeptrack/shared/roles'
import { isHttpError, type HttpError } from '@src/errors/http-error'
import { TranslatedError } from '@src/errors/translated-error'
import { TranslatedFieldError } from '@src/errors/translated-field-error'
import type { User } from '@src/types/user'
import type { DtoRecord } from './dto'

export interface SignedInUserDto extends DtoRecord {
  id: string
  username: string
  firstName: string
  lastName: string
  organismRole: string | null
  roles: string[]
}

/** `POST /authenticate` and `GET /me`. */
export interface AuthenticationDto {
  user: SignedInUserDto
}

// The old server only tells these refusals apart by their French message (see doc/plan/backend.md).
const ACCOUNT_DISABLED_MESSAGE = 'Le compte a été désactivé'
const INVALID_PASSWORD_MESSAGE = 'Mot de passe invalide'

const backendMessage = (error: HttpError) => (error.data as { message?: string } | undefined)?.message

export const toUser = ({ id, username, firstName, lastName, organismRole, roles }: SignedInUserDto): User => ({
  id,
  username,
  name: `${firstName} ${lastName}`.trim(),
  firstName,
  lastName,
  organismRole: organismRole ?? null,
  permissions: permissionsFromRoles(roles),
})

/** What a failed sign-in throws: a refusal (401) as a `TranslatedError`, anything else as is. */
export const toLoginError = (error: unknown): unknown =>
  isHttpError(error) && error.status === 401
    ? new TranslatedError(
        backendMessage(error) === ACCOUNT_DISABLED_MESSAGE ? 'login.accountDisabled' : 'login.invalidCredentials',
      )
    : error

/** What a failed password change throws: a wrong current password on `oldPassword`, anything else as is. */
export const toChangePasswordError = (error: unknown): unknown =>
  isHttpError(error) && error.status === 400 && backendMessage(error) === INVALID_PASSWORD_MESSAGE
    ? new TranslatedFieldError('oldPassword', 'profile.password.invalidOldPassword')
    : error
