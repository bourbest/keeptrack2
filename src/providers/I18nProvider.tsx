import i18n from '@src/i18n'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { useI18nReady } from './I18nProvider-hooks'

/** Renders nothing until translations are loaded, so no descendant reads an empty store. The boot splash covers the wait. */
const I18nProvider = ({ children }: { children: ReactNode }) => {
  const ready = useI18nReady()

  if (!ready) return null
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
}

export default I18nProvider
