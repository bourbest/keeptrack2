import { DefaultNamespace, FlatNamespace, KeyPrefix, ParseKeys, default as i18n } from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import ChainedBackend, { type ChainedBackendOptions } from 'i18next-chained-backend'
import HttpBackend from 'i18next-http-backend'
import resourcesToBackend from 'i18next-resources-to-backend'
import { FallbackNs, initReactI18next } from 'react-i18next'
import type CoreResources from './resources'

export type { CoreResources }

// Export bridge so that consumers doesn't import their own i18next instance and have access to the types of i18next
export * from 'i18next'

export { default as LocaleProvider } from './LocaleProvider'
export type { LocaleProviderProps } from './LocaleProvider'

// Type utility to convert number enum values to string literals
export type NumberToString<T> = T extends number ? `${T}` : never

// Combined type for both string and number enum keys
// i18next is using {} as a type for the default option type. So I have no choice then to use {} here.
export type EnumKey<
  KPrefix extends KeyPrefix<FallbackNs<NS>>,
  T,
  NS extends FlatNamespace = DefaultNamespace,
> = T extends number
  ? // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    NumberToString<T> extends ParseKeys<FallbackNs<NS>, {}, KPrefix>
    ? T
    : never
  : // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    T extends ParseKeys<FallbackNs<NS>, {}, KPrefix>
    ? T
    : never

const SUPPORTED_COMMON_NAMESPACES = new Set(['validation', 'enum', 'global'] as const)

/**
 * @deprecated Mount `GlobalDesignSystemProvider` (or the legacy `GlobalProvider`)
 * instead — it mounts `LocaleProvider`, which initializes i18n and owns the render
 * gate. Calling this by hand means the app boots i18n in two places.
 */
export const initializeI18N = (additionalNamespaces: string[] = []) =>
  i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .use(ChainedBackend)
    .init<ChainedBackendOptions>({
      load: 'currentOnly',
      fallbackLng: 'fr',
      returnNull: false,
      returnObjects: true,
      debug: false,
      supportedLngs: ['fr', 'en'],
      // Persist the active language to localStorage (key `i18nextLng`) so pre-React
      // code — notably the boot splash in index.html — can read it before the bundle
      // loads and render its caption in the right language.
      detection: {
        order: ['localStorage', 'navigator', 'htmlTag'],
        caches: ['localStorage'],
        lookupLocalStorage: 'i18nextLng',
      },
      interpolation: {
        escapeValue: false,
      },
      ns: ['translation', ...SUPPORTED_COMMON_NAMESPACES, ...additionalNamespaces],
      backend: {
        backends: [
          // First lookup in @ds/core for SUPPORTED_COMMON_NAMESPACES
          resourcesToBackend((language: string, namespace: string) => {
            if (SUPPORTED_COMMON_NAMESPACES.has(namespace as never)) {
              return import(`../locales/${language}/${namespace}.json`).catch((e) => {
                console.error(`Failed to load ${namespace} for ${language}`, e)
              })
            }
            return Promise.resolve({})
          }),
          // If namespace not supported, fallback to the consumer public folder
          HttpBackend,
        ],
      },
    })

export default i18n
