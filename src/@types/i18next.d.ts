import type { CoreResources } from '@ds/core/i18n'
import type translationFr from '../../public/locales/fr/translation.json'

interface Resources extends CoreResources {
  translation: typeof translationFr
}

declare module '@ds/core/i18n' {
  // Extend CustomTypeOptions
  interface CustomTypeOptions {
    returnNull: false
    returnObjects: false
    // custom resources type
    resources: Resources
  }
}
