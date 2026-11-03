import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    // One mongod (MongoDB 4.0, as production) for the run; each test file gets its own database.
    globalSetup: ['src/testing/global-setup.ts'],
    // The first run downloads the mongod binary into the shared cache.
    hookTimeout: 120_000,
  },
})
