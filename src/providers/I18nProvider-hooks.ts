import i18n, { initializeI18n } from '@src/i18n'
import { useEffect, useState } from 'react'

/** Loads the translations once; `true` when they are in the store. */
export const useI18nReady = () => {
  const [ready, setReady] = useState(i18n.isInitialized)

  useEffect(() => {
    if (!ready) void initializeI18n().then(() => setReady(true))
  }, [ready])

  return ready
}
