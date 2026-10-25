import { useEffect, useState, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import i18n, { initializeI18N } from '.'

export interface LocaleProviderProps {
  /**
   * Extra i18n namespaces to load beyond the @ds/core defaults
   * (`translation`, `validation`, `enum`, `global`). Read once on first mount —
   * i18n initializes a single time, so later changes are ignored.
   */
  namespaces?: string[]
  children: ReactNode
}

/**
 * The locale/translation root: runs `initializeI18N()` once and renders
 * `<I18nextProvider>` over the shared @ds/core `i18n` instance, so consuming
 * apps drop the `initializeI18N().then(() => render(...))` boilerplate and the
 * manual `<I18nextProvider>` from their entrypoint. Idempotent — safe to mount
 * even if i18n was already initialized elsewhere.
 *
 * A **blocking gate**: it renders nothing until i18n has initialized, so no
 * descendant ever calls `useTranslation` against an empty store. Mount it above
 * whatever controls your loading splash (e.g. `@ds/ui`'s `AppLoader`) so the
 * splash stays up over the init window.
 */
export const LocaleProvider = ({ namespaces, children }: LocaleProviderProps) => {
  const [ready, setReady] = useState(() => i18n.isInitialized)

  useEffect(() => {
    if (i18n.isInitialized) {
      setReady(true)
      return
    }
    let active = true
    void initializeI18N(namespaces).then(() => {
      if (active) setReady(true)
    })
    return () => {
      active = false
    }
    // Init runs once; `namespaces` is read at that single init and intentionally
    // not a dependency (i18n cannot re-init).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!ready) return null
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
}

export default LocaleProvider
