import react from '@vitejs/plugin-react-swc'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import tsconfigPaths from 'vite-tsconfig-paths'

// The sidebar footer shows the app version.
const { version } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  build: { sourcemap: true },
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
})
