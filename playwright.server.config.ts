import { defineConfig } from '@playwright/test'
import mockConfig from './playwright.config'
import type { ModeApi } from './tests/e2e/fixtures'

// The same suite against the real server (`pnpm test:e2e:server`): the frontend built with the mock off
// (`dist-e2e-server/`), one `mongod` for the run (global setup), one server and one database per worker, reset to the
// mock's seed before each test (tests/e2e/fixtures.ts). See doc/conventions/playwright.md.
export default defineConfig<{ modeApi: ModeApi }>({
  ...mockConfig,
  globalSetup: './tests/e2e/server/global-setup.ts',
  // Each worker's server gives its own address (fixture `baseURL`).
  use: { ...mockConfig.use, baseURL: undefined, modeApi: 'serveur' },
  webServer: undefined,
})
