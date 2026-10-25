import i18n, { initializeI18n } from '@src/i18n'
import { useEffect, useState, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'

/** Renders nothing until translations are loaded, so no descendant reads an empty store. The boot splash covers the wait. */
const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [ready, setReady] = useState(i18n.isInitialized)

  useEffect(() => {
    if (!ready) void initializeI18n().then(() => setReady(true))
  }, [ready])

  if (!ready) return null
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
}

export default I18nProvider
