import type { User } from '@src/types/user'
import { useMutation } from '@tanstack/react-query'
import { toChangePasswordError, toLoginError, toUser, type AuthenticationDto } from './auth-transform'
import { http } from './http'

export interface Credentials {
  username: string
  password: string
}

/** Sets the session cookie. Throws a `TranslatedError` when refused. */
export const login = async (credentials: Credentials): Promise<User> => {
  try {
    const { user } = await http.post<AuthenticationDto>('/authenticate', credentials, { withoutSession: true })
    return toUser(user)
  } catch (error) {
    throw toLoginError(error)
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
    throw toChangePasswordError(error)
  }
}

/** The signed-in account's password; its session stays valid. A wrong current password fails on `oldPassword`. */
export const useChangePassword = () => useMutation({ mutationFn: changePassword, meta: { inlineError: true } })
