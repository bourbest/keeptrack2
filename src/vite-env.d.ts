/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENV: string
  /** API origin/prefix prepended to `http` request paths; defaults to same-origin. */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** package.json's version, injected by `define` in vite.config.ts. */
declare const __APP_VERSION__: string
