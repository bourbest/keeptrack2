import { defineConfig, devices } from '@playwright/test'
import { AUTH_FILE } from './tests/e2e/auth-file'

// Bundled e2e build (MSW mock, dev pages) served by `vite preview`, rebuilt each run; `E2E_DEV_SERVER=1`: the dev
// server instead, reused if already running. See doc/conventions/playwright.md.
const devServer = !!process.env.E2E_DEV_SERVER
const PORT = devServer ? 5173 : 4180
const baseURL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'line' : 'list',
  use: {
    baseURL,
    locale: 'fr-CA',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: AUTH_FILE },
      dependencies: ['setup'],
    },
  ],
  webServer: devServer
    ? { command: `pnpm dev --port ${PORT} --strictPort`, url: baseURL, reuseExistingServer: !process.env.CI }
    : { command: `pnpm build:e2e && pnpm preview:e2e --port ${PORT} --strictPort`, url: baseURL },
})
