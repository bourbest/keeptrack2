import type { AppUser } from '@ds/ui'
import { mockResponse } from './mock/mock-latency'

const MOCK_PASSWORD = 'ok'

export interface Credentials {
  username: string
  password: string
}

/** Mock sign-in: any username with the password "ok". Resolves `null` on bad credentials. */
export const login = async ({ username, password }: Credentials): Promise<AppUser | null> => {
  if (password !== MOCK_PASSWORD) return mockResponse(null)
  const [firstName = '', ...rest] = username.split(/[.\s_-]+/)
  return mockResponse({
    id: username,
    name: [firstName, ...rest].join(' '),
    firstName,
    lastName: rest.join(' '),
    email: `${username}@example.com`,
    rights: {},
  })
}
