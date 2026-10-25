import { useReauthenticationHandler } from './ReauthenticationHandler-hooks'

/** Renders nothing: place it under `AuthProvider` and `DialogProvider`. */
const ReauthenticationHandler = () => {
  useReauthenticationHandler()
  return null
}

export default ReauthenticationHandler
