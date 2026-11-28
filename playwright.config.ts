import { defineConfig, devices } from '@playwright/test'
import { AUTH_FILE } from './tests/e2e/auth-file'

// Against the real server: the frontend built once per run (`dist-e2e/`, dev pages included), one `mongod` for the run
// (global setup), one server and one database per worker, reset to the seed before each test (tests/e2e/fixtures.ts).
// See doc/conventions/playwright.md.
export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/server/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? 'line' : 'list',
  // Each worker's server gives its own address (fixture `baseURL`).
  use: {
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
})
