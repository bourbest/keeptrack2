import i18next from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import HttpBackend from 'i18next-http-backend'
import { initReactI18next } from 'react-i18next'
import type translationEn from '../../public/locales/en/translation.json'
import type translationFr from '../../public/locales/fr/translation.json'

// `t()` keys are typed from French (src/@types/i18next.d.ts): this fails to compile when English is missing a key or
// has an extra one. In a .ts file because `skipLibCheck` also skips our own .d.ts files.
type SameShape<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
type Assert<T extends true> = T
export type _EnglishMatchesFrench = Assert<SameShape<typeof translationEn, typeof translationFr>>

export const SUPPORTED_LANGUAGES = ['fr', 'en'] as const
export type Language = (typeof SUPPORTED_LANGUAGES)[number]

export const initializeI18n = async () => {
  // eslint-disable-next-line import-x/no-named-as-default-member -- chaining on the default instance is i18next's API
  await i18next
    .use(LanguageDetector)
    .use(HttpBackend)
    .use(initReactI18next)
    .init({
      load: 'currentOnly',
      fallbackLng: 'fr',
      supportedLngs: SUPPORTED_LANGUAGES,
      // localStorage `i18nextLng` is also what pre-React code (the boot splash) can read.
      detection: { order: ['localStorage', 'navigator', 'htmlTag'], caches: ['localStorage'] },
      interpolation: { escapeValue: false },
    })
}

export default i18next
