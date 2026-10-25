import react from '@vitejs/plugin-react-swc'
import { msw } from 'msw/vite'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// The sidebar footer shows the app version.
const { version } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  // msw serves the mock worker in dev; a build only gets it if `virtual:msw` survives the `DEV` guard in main.tsx.
  plugins: [react(), msw()],
  resolve: { tsconfigPaths: true },
  build: { sourcemap: true },
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
})
