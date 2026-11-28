# Environment variables

**When to read:** adding or reading a build-time setting (`import.meta.env`, `.env.*`). The server's runtime settings: [server](server.md) (`server/.env.example`).

## Rules

- Three committed files: `.env.development` (local values; `/api` is proxied to `pnpm dev:server` by `vite.config.ts`), `.env.production` (variable names with non-secret values; production values are set by hand before the build) and `.env.e2e` (the E2E build, `vite build --mode e2e`, served by the worker servers; its `NODE_ENV=development` keeps `import.meta.env.DEV` true in that bundle, see `playwright.md` §12). No `.env.local`.
- Every variable (but `.env.e2e`'s `NODE_ENV`) is `VITE_`-prefixed, present in **every** file and declared `readonly` in `src/vite-env.d.ts` (strings, even for flags).
- No secrets: everything ends up in the bundle.
- Each service reads its own variable where it uses it (`http.ts` reads `VITE_API_URL`); no central config object.
- A condition that must drop code from the production build keeps `import.meta.env.DEV` inline: the bundler does not fold a constant imported from another module.
- Build mode checks use Vite's built-ins (`import.meta.env.DEV`, `MODE`), not a custom variable.
- Values that must change without a rebuild do not belong in env files.

## Example

```
# .env.development
VITE_API_URL=/api

# .env.production
VITE_API_URL=/api
```

```ts
// src/api/http.ts
const BASE_URL = import.meta.env.VITE_API_URL
```

## Avoid

- `process.env.*`.
- A variable added to one file only, or not declared in `vite-env.d.ts`.
- `?? ''` fallbacks that hide a missing variable.

## Source

Adapted from `react-env-variables` (continuousai catalog). No ARM tokens or `getEnvRuntimeVariable`: no pipeline substitutes values after the build. See `plan.md`, journal, step 0.6.
