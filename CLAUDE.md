# KeepTrack — CLAUDE.md

React + TypeScript SPA (Vite, TanStack Query, MUI), structured like `Loan/frontend`. The `@if` design system is **copied** into `src/design-system/` (from `Iceberg.Common/frontend-core` + `frontend-mui`) instead of installed from the Azure feed.

## Source layout

- `src/design-system/core/*`, `src/design-system/ui/*` — copied `@if/core` / `@ds/ui` sources (synced from Iceberg.Common 5.2.276, `bcaed3a`), reached through the `@ds/core/*` and `@ds/ui` tsconfig paths. Only the files the app uses plus their import closure; `mui/index.ts` is a hand-written barrel over that subset. Excluded from lint.
- `src/api/` — API modules + TanStack Query hooks. Currently mocked (`src/api/mock/`): reads from in-memory data, writes are acknowledged and only land in the query cache
- `src/components/` — shared UI components (used by more than one page)
- `src/containers/` — page-level components and `Router.tsx`; components used by a single page live in `containers/[Page]/components/`
- `src/contexts/`, `src/providers/` — React contexts / providers (`AuthProvider`: mock login, session in localStorage)
- `src/types/` — shared types
- `public/locales/{en,fr}/` — i18next translations

## Commands

`pnpm install` · `pnpm dev` · `pnpm check` (tsc) · `pnpm build` · `pnpm lint` · `pnpm prettier`

## Conventions

- Formatting: no semicolons, single quotes, 120 char width
- Forms: `FormContainer` + `Controlled*` fields with a yup schema from `@ds/core/yup`
- Server state goes through TanStack Query; HTTP calls go through `http` (`src/api/http.ts`, a `fetch` wrapper) — never call fetch from components. No axios.
- Use `@ds/ui` components first (lint bans raw `Typography`, `MenuItem`, `Paper`, …)
- All user-facing text needs `en` and `fr` keys
- Adding an `@ds/ui` component: copy it and its import closure from Iceberg.Common, then export it from `src/design-system/ui/index.ts`

## Local changes to the copied code

The copy stays byte-identical to upstream except for the edits below (it is in `.prettierignore` and excluded from lint), so a resync is a diff against Iceberg.Common followed by re-applying them.

- `core/i18n/index.ts`, `core/i18n/resources.ts`: locale path `../../locales` → `../locales`
- `mui/error/describeError.ts`, `mui/input/utils.tsx`: casts on `t()` results (the app's i18n resource typing is stricter than the library's own build)
- axios removed: `core/utils/axios.ts` replaced by `core/utils/http.ts` (`HttpError`, `isHttpError`; re-exported from `core/utils/index.ts`). `isAxiosError(e)` → `isHttpError(e)`, `e.response?.status` / `e.response?.data` → `e.status` / `e.data`, "no response" → `status === undefined`, in `mui/error/describeError.ts`, `mui/error/types.ts` (`AnyError`), `mui/components/ResourceContainer/resolve.ts`
- ESLint configs on `defineConfig` from `eslint/config` (typescript-eslint's deprecated `tseslint.config` / `ConfigArray` / `InfiniteDepthConfigWithExtends` dropped): `core/eslint.ts`, `mui/eslint.ts`; obsolete eslint-9-compat comment removed from `core/eslint.ts`
- Application Insights removed: `core/telemetry/` deleted (not copied on resync); `trackError` call (`componentDidCatch`) dropped from `mui/error/AppErrorBoundary.tsx`, `useTelemetryRoute()` dropped from `mui/navigation/useLocationHistoryTracker.ts`, telemetry mention dropped from the `clearUserPreferences` doc in `core/storage/preferences.ts`
