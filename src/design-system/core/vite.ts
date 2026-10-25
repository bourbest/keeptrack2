import dynamicImportVars from '@rollup/plugin-dynamic-import-vars'
import react from '@vitejs/plugin-react-swc'
import type { UserConfigFnObject } from 'vite'
import tsconfigPaths from 'vite-tsconfig-paths'

/**
 * Recommended vite config for react app
 *
 * IMPORTANT: This config must be used with the tsconfig.shared.json typescript config
 *
 * @returns React Vite config
 *
 * @exemple defineConfig(viteConfig)
 */
export const viteConfig: UserConfigFnObject = () => ({
  plugins: [tsconfigPaths(), react()],
  // Force esbuild to emit ASCII-only output (escape non-ASCII chars as \xXX / \uXXXX).
  // Mitigates parse-time SyntaxError in non-spec-compliant environments (e.g. Facebook
  // Android in-app WebView) that decode module scripts as latin-1 instead of UTF-8.
  // NOTE: esbuild does NOT escape inside regex literals — those must use \uXXXX in
  // source. The companion ESLint rule `no-restricted-syntax` (in eslint.ts) enforces
  // this for regex literals.
  esbuild: {
    charset: 'ascii',
  },
  build: {
    // Never override the default build target. https://vite.dev/config/build-options#build-target
    // default is 'modules' for basic native ESM support which is an 97% support of browsers in Canada
    // It's better to keep unset to always have Vite default target for automatic management of browserslist
    sourcemap: true,
    rollupOptions: {
      // Necessary for dynamic import with variable to work with Vite and Rollup
      // Currently used in the i18n plugin to load the locale files dynamically
      plugins: [dynamicImportVars()],
    },
  },
})
