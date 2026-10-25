import type { Labels } from '@src/types/common'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

export type Language = keyof Labels

/** The app's language, as a key of `Labels`. */
export const useLanguage = (): Language => {
  const { i18n } = useTranslation()
  return i18n.resolvedLanguage === 'en' ? 'en' : 'fr'
}

/** Picks a template text in the app's language. */
export const useLabel = () => {
  const language = useLanguage()
  return useCallback((labels: Labels) => labels[language], [language])
}
