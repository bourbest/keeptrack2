import type translationFr from '../../public/locales/fr/translation.json'

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof translationFr }
  }
}
