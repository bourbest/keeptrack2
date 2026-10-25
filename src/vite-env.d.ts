/// <reference types="vite/client" />
/// <reference types="msw/vite/client" />

interface ImportMetaEnv {
  /** API origin/prefix prepended to `http` request paths (`/api` for same-origin). */
  readonly VITE_API_URL: string
  /** `'true'`: the MSW mock answers the API (dev builds only). */
  readonly VITE_API_MOCK: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** package.json's version, injected by `define` in vite.config.ts. */
declare const __APP_VERSION__: string
