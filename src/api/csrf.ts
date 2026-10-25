const CSRF_STORAGE_KEY = 'keeptrack.csrf'

/** Header the server checks on every write (the auth cookie is sent automatically, so it alone proves nothing). */
export const CSRF_HEADER = 'x-csrf-token'

/**
 * The token received at sign-in, kept with the session so a reload keeps writing. Read on every request: a call replayed
 * after a reconnection sends the new token.
 */
export const getCsrfToken = (): string | null => {
  try {
    return localStorage.getItem(CSRF_STORAGE_KEY)
  } catch {
    return null
  }
}

export const setCsrfToken = (token: string | null) => {
  if (token) localStorage.setItem(CSRF_STORAGE_KEY, token)
  else localStorage.removeItem(CSRF_STORAGE_KEY)
}
