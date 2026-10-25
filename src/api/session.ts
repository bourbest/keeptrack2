import { isHttpError } from '@src/errors/http-error'

/** Asks the user to sign in again; resolves `true` once they did, `false` if they gave up. */
export type Reauthenticate = () => Promise<boolean>

let reauthenticate: Reauthenticate | undefined
let pending: Promise<boolean> | undefined

/** Registered by the React tree (see `ReauthenticationHandler`); returns the unregister function. */
export const setReauthenticate = (handler: Reauthenticate) => {
  reauthenticate = handler
  return () => {
    if (reauthenticate === handler) reauthenticate = undefined
  }
}

/**
 * Runs an authenticated call. On a 401, waits for the user to sign in again, then replays the call once.
 * Concurrent 401s share the same prompt; a call that fails again, or a prompt that is cancelled, rejects with the 401.
 */
export const withSession = async <T>(call: () => Promise<T>): Promise<T> => {
  try {
    return await call()
  } catch (error) {
    if (!isHttpError(error) || error.status !== 401 || !reauthenticate) throw error
    pending ??= reauthenticate().finally(() => (pending = undefined))
    if (!(await pending)) throw error
    return call()
  }
}
