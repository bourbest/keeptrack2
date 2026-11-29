/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react-swc'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

// The sidebar footer shows the app version.
const { version } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8')) as { version: string }

// i18next-http-backend reads the translations once at startup and Vite has no HMR for `public/`: reload on change.
const reloadOnLocaleChange = (): Plugin => ({
  name: 'reload-on-locale-change',
  apply: 'serve',
  configureServer(server) {
    server.watcher.on('change', (file) => {
      if (file.replaceAll('\\', '/').includes('/public/locales/')) server.ws.send({ type: 'full-reload' })
    })
  },
})

// `pnpm dev` / `pnpm dev:web`: the API and the stored files come from `pnpm dev:server`'s default port. 127.0.0.1: the
// server listens on IPv4, `localhost` may resolve to ::1.
const BACKEND = 'http://127.0.0.1:5050'

export default defineConfig({
  plugins: [react(), reloadOnLocaleChange()],
  resolve: { tsconfigPaths: true },
  build: { sourcemap: true },
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  server: { proxy: { '/api': BACKEND, '/public/uploaded-files': BACKEND } },
  // Unit tests only: tests/e2e/ is Playwright's.
  test: { include: ['src/**/*.test.{ts,tsx}', 'checks/**/*.test.ts'] },
})
