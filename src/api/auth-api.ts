import { permissionsFromRoles } from '@keeptrack/shared/roles'
import { isHttpError, type HttpError } from '@src/errors/http-error'
import { TranslatedError } from '@src/errors/translated-error'
import { TranslatedFieldError } from '@src/errors/translated-field-error'
import type { User } from '@src/types/user'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { DtoRecord } from './dto'
import { http } from './http'

export interface Credentials {
  username: string
  password: string
}

interface SignedInUserDto extends DtoRecord {
  id: string
  username: string
  firstName: string
  lastName: string
  organismRole: string | null
  roles: string[]
}

/** `POST /authenticate` and `GET /me`. */
interface AuthenticationDto {
  user: SignedInUserDto
}

// The old server only tells these refusals apart by their French message (see doc/plan/backend.md).
const ACCOUNT_DISABLED_MESSAGE = 'Le compte a été désactivé'
const INVALID_PASSWORD_MESSAGE = 'Mot de passe invalide'

const backendMessage = (error: HttpError) => (error.data as { message?: string } | undefined)?.message

const toUser = ({ id, username, firstName, lastName, organismRole, roles }: SignedInUserDto): User => ({
  id,
  username,
  name: `${firstName} ${lastName}`.trim(),
  firstName,
  lastName,
  organismRole: organismRole ?? null,
  permissions: permissionsFromRoles(roles),
})

/** Sets the session cookie. Throws a `TranslatedError` when refused. */
export const login = async (credentials: Credentials): Promise<User> => {
  try {
    const { user } = await http.post<AuthenticationDto>('/authenticate', credentials, { withoutSession: true })
    return toUser(user)
  } catch (error) {
    if (!isHttpError(error) || error.status !== 401) throw error
    throw new TranslatedError(
      backendMessage(error) === ACCOUNT_DISABLED_MESSAGE ? 'login.accountDisabled' : 'login.invalidCredentials',
    )
  }
}

/**
 * The session's user as the server knows it now (rights, profile): the server reads the account again and renews the
 * cookie. A 401 goes through the reconnection dialog, as any authenticated call.
 */
export const getCurrentUser = async (): Promise<User> => toUser((await http.get<AuthenticationDto>('/me')).user)

/** Clears the session cookie. Best effort: the local session is dropped whatever happens. */
export const logout = async () => {
  try {
    await http.delete('/authenticate', undefined, { withoutSession: true })
  } catch {
    // Signed out locally anyway; the cookie expires on its own.
  }
}

interface ChangePasswordVariables {
  oldPassword: string
  newPassword: string
}

const changePassword = async ({ oldPassword, newPassword }: ChangePasswordVariables) => {
  try {
    await http.post<void>('/my-account/change-password', { oldPassword, newPassword, confirmPassword: newPassword })
  } catch (error) {
    if (isHttpError(error) && error.status === 400 && backendMessage(error) === INVALID_PASSWORD_MESSAGE) {
      throw new TranslatedFieldError('oldPassword', 'profile.password.invalidOldPassword')
    }
    throw error
  }
}

/** The signed-in account's password; its session stays valid. A wrong current password fails on `oldPassword`. */
export const useChangePassword = () => useMutation({ mutationFn: changePassword, meta: { inlineError: true } })

// Mock server only (`/__mock/*`, see src/api/mock/): dev menu actions.

/** Expires the mock session, then fires two authenticated calls: one reconnection prompt, both replayed. */
export const useExpireMockSession = () =>
  useMutation({
    mutationFn: async () => {
      await http.post('/__mock/expire-session')
      await Promise.all([http.get('/list-options'), http.get('/list-options')])
    },
    meta: { success: 'auth.sessionValid' },
  })

/** Restores the mock database to its seed; every cached query is stale. */
export const useResetMockData = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => http.post('/__mock/reset'),
    meta: { success: 'auth.mockDataReset' },
    onSuccess: () => queryClient.invalidateQueries(),
  })
}
