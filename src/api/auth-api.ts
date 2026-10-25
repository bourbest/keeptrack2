import { TranslatedError } from '@src/components/Error/TranslatedError'
import { PERMISSIONS, type Permission, type User } from '@src/types/user'
import { useMutation } from '@tanstack/react-query'
import {
  expireMockSession,
  mockAuthenticatedResponse,
  mockFailure,
  mockResponse,
  startMockSession,
} from './mock/mock-latency'

const MOCK_PASSWORD = 'ok'

// Mock accounts by username, to try guards and navigation; any other username gets every permission.
const MOCK_PROFILES: Record<string, Permission[] | 'disabled'> = {
  admin: [...PERMISSIONS],
  intervenant: ['clientFiles.access', 'clientFiles.readContent'],
  saisie: [],
  desactive: 'disabled',
}

export interface Credentials {
  username: string
  password: string
}

/** Mock sign-in: any username with the password "ok". Throws a `TranslatedError` when refused. */
export const login = async ({ username, password }: Credentials): Promise<User> => {
  if (password !== MOCK_PASSWORD) return mockFailure(new TranslatedError('login.invalidCredentials'))
  const permissions = MOCK_PROFILES[username] ?? [...PERMISSIONS]
  if (permissions === 'disabled') return mockFailure(new TranslatedError('login.accountDisabled'))

  startMockSession()
  const [firstName = '', ...rest] = username.split(/[.\s_-]+/)
  return mockResponse({
    id: username,
    name: [firstName, ...rest].join(' '),
    firstName,
    lastName: rest.join(' '),
    email: `${username}@example.com`,
    permissions,
  })
}

/** Mock only: the server forgets the session, so the next authenticated call answers 401. */
export const expireSession = expireMockSession

/**
 * Mock only: two concurrent authenticated calls, to try the reconnection prompt (one prompt for both, both replayed).
 */
export const useCheckSession = () =>
  useMutation({
    mutationFn: () => Promise.all([mockAuthenticatedResponse(true), mockAuthenticatedResponse(true)]),
    meta: { success: 'auth.sessionValid' },
  })
