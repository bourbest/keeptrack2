import { HttpError } from '@src/errors/http-error'
import { withSession } from '../session'

const MOCK_LATENCY_MS = 300

let sessionExpired = false

const delay = () => new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS))

/** Resolves a deep copy of `value` after a simulated network delay, so callers never share the mock's objects. */
export const mockResponse = async <T>(value: T): Promise<T> => {
  await delay()
  return structuredClone(value)
}

/** Rejects with `error` after the simulated network delay. */
export const mockFailure = async (error: Error): Promise<never> => {
  await delay()
  throw error
}

/** The mock server's session: started by a sign-in, expired on demand to test the reconnection prompt. */
export const startMockSession = () => (sessionExpired = false)
export const expireMockSession = () => (sessionExpired = true)

/** `mockResponse` for an endpoint that needs a session: answers 401 once it expired, like `http` would. */
export const mockAuthenticatedResponse = <T>(value: T): Promise<T> =>
  withSession(async () => {
    if (sessionExpired) return mockFailure(new HttpError('Request failed with status code 401', 401))
    return mockResponse(value)
  })
