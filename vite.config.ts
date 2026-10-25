import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteConfig } from './src/design-system/core/vite'

// `DashboardLayout` shows the app version in the sidebar footer and has no default for it.
const { version } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig((env) => ({
  ...viteConfig(env),
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
}))
