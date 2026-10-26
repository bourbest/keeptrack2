import { defineConfig, devices } from '@playwright/test'
import { AUTH_FILE } from './tests/e2e/auth-file'

const PORT = 5173
const baseURL = `http://localhost:${PORT}`

// Against the dev server and its MSW mock (VITE_API_MOCK in .env.development). See doc/conventions/playwright.md.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'line' : 'list',
  // The dev server serves ~250 unbundled modules per fresh context: with every worker booting at once, the boot splash
  // can outlast the default 5 s.
  expect: { timeout: 15_000 },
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
  webServer: {
    command: `pnpm dev --port ${PORT} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
})
