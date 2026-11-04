# KeepTrack — CLAUDE.md

React + TypeScript SPA (Vite, TanStack Query, MUI 9), structured like `Loan/frontend`. No design-system library: raw MUI with an app theme and a handful of app-owned building blocks.

## Source layout

pnpm workspace: the root is the frontend; `shared/` (`@keeptrack/shared`: pure TS, no DOM / Node / React, imported by module as source: document values validation `document-validation.ts`, roles ↔ permissions and `Permission` `roles.ts`, system form ids `system-forms.ts`) and `server/` (`@keeptrack/server`: the API, Node 24 + Fastify 5 + zod 4 + `mongodb` 6.16 on MongoDB 4.0, see below). `shared/` imports neither `src/` nor `server/`; `src/` and `server/` never import each other.

- `src/theme/` — MUI theme ("Fresh": cyan primary, teal secondary, Inter): `palette.ts`, `typography.ts`, `components.ts` (overrides), `theme.ts` (assembly + type augmentation), `print-color-scheme.ts` (light scheme forced on paper), `ThemeProvider.tsx`
- `src/i18n/` — i18next init (`index.ts`) and the yup locale (`yup-locale.ts`, imported first in `main.tsx`)
- `src/api/` — API modules + TanStack Query hooks, `queryClient` (`query-client.ts`), `http` (`http.ts`), 401 replay (`session.ts`). Wire format = the old Express API; in dev, an MSW mock answers it (`src/api/mock/`, `VITE_API_MOCK`)
- `src/components/` — shared UI: `Form/` (`FormContainer`, `Controlled*`, `FormSection`, `FieldGrid`, Tiptap rich text editor), `Dialog/` (`useConfirmDialog`, `useFormDialog`), `Auth/` (`usePermissions`, `RequirePermission`, `ProtectedRoute`, reconnection dialog), `Error/` (`ErrorAlert`, `ErrorPage`, `RouteErrorPage`, `AppErrorBoundary`), `Layout/` (app shell, `PageContainer`, pickers, `Wordmark`, `TooltipIconButton`), `Table/` (`TableCard`, `useSelection`, `SelectionToolbar`, `ListFilters`, `EmptyState`); domain UI shared by several containers in `<Domain>/`
- `src/containers/` — one folder per feature (pages, `<feature>-routes.tsx`: `RouteObject[]`, `<feature>-paths.ts`: path builder), assembled by `Router.tsx`; components used by a single page live in `containers/[Page]/components/`
- `src/form-engine/` — dynamic forms engine: `TemplateForm` (generated yup schema, defaults, controls), `TemplateView` (read-only / print); no API call, everything through props. Test bench at `/dev/form-engine` (dev builds only)
- `src/hooks/` — generic hooks (`useRouteParam`, `useUrlFilters`, `useDebouncedInput`, `useBackPath` / `useFromHere` for back buttons, `useFormatDay`)
- `src/errors/` — `HttpError`, `TranslatedError` (`TranslatedFieldError` for one form field), `describeError` (a leaf, like `types/`)
- `src/contexts/`, `src/providers/` — React contexts / providers (auth: user kept in localStorage, refreshed at startup by `GET /me`; toast store + `SnackbarHost`, dialog host, i18n gate)
- `src/types/` — domain models (a leaf: imports nothing from `src/`)
- `public/locales/{en,fr}/translation.json` — i18next translations (incl. `common`, `validation`, `errors`)
- `server/src/` — `main.ts` (start), `app.ts` (`buildApp(config)`: Fastify, error handler, helmet, Mongo, static + SPA fallback), `config.ts` (env variables, zod; `server/.env.example`), `errors.ts` (`{ message, code?, errors? }`), `api.ts` (the `/api` scope: session required but on `config: { anonymous: true }` routes), `auth/` (JWT session cookie `KT-Auth` with recheck, `requirePermission` / `assertNotBlocked` guards, `/authenticate`, `/me`, `/my-account/change-password`, `passwords.ts`), one folder per domain module (`list-options/`, `accounts/`, `blocked-files/`, `form-templates/`, `form-shortcuts/`, `clients/` (with `cascade.ts`: the ordered, idempotent deletion of client files, and `purge.ts`), `client-links/`, `subscriptions/`, `documents/`, `notifications/`, `uploaded-files/`, `reports/`: `routes.ts` + test), `notifications/notify.ts` (`notifyFollowers`, `deleteNotificationsOf`), `uploaded-files/content.ts` (contents under their `uri`, `/public/uploaded-files/*`: session and rights outside `/api`), `uploaded-files/storage.ts` (`uri` → path under `UPLOAD_ROOT`, `fileUri`, streamed write, removal), `content-disposition.ts` (downloads), `reports/workbook.ts` (`sendWorkbook`: xlsx streamed from a cursor, `exceljs`) and `reports/columns.ts` (the old Excel report's columns), `lists.ts` (pagination, filters, name search, batches of ids), `sanitize-html.ts` (stored HTML), `db/` (stored collection types, `_id` / ObjectId / Date conversions by collection: `codecs.ts`), `testing/` (`mongod` 4.0, `setupTestApp`, `setupTestDb`, `testAccounts` / `signIn`, `testClientForm` / `testClient`, `testDocument` and templates, `testFile` / `multipart`), `initdb/` (the old initdb's revision chain, `DbRevision`, `main.ts` its CLI); `server/scripts/dev.ts` (dev backend, runs initdb first), `server/scripts/prod-counts.js` (production counts, legacy `mongo` shell, read-only, numbers only). Conventions: `doc/conventions/server.md`
- `doc/deploiement.md` — deploying to production (artifacts, `.env`, `UPLOAD_ROOT`, backup, initdb, service, checks, rollback, counts)
- `doc/conventions.md`, `doc/conventions/` — coding conventions (index + one file per topic); folders and import boundaries (lint-enforced) in `doc/conventions/structure.md`

## Commands

`pnpm install` · `pnpm dev` (mock) · `pnpm dev:server` (the API in watch mode on a local `mongod` 4.0, data in `server/.dev-data/`) + `pnpm dev:backend` (Vite, mock off, `/api` and `/public/uploaded-files` proxied to it) · `pnpm initdb` (creates or upgrades the database: `MONGO_URL`, `MONGO_DB` from the environment or `server/.env`; in production `node --env-file=.env server/dist/initdb.js`) · `pnpm check` (tsc) · `pnpm build` (`dist/`, `server/dist/main.js` and `server/dist/initdb.js`, run with `node --env-file=.env server/dist/main.js`: `pnpm start`, `server/.env`) · `pnpm release` (the artifacts to deploy, `release/`: `server/` = `dist/` + production `node_modules/` (`pnpm deploy`), `web/` = the front; procedure: `doc/deploiement.md`) · `pnpm lint` (oxlint + tsgolint: `oxlint.config.ts`, local rules in `lint/`) · `pnpm test` (vitest); `check`, `build`, `lint`, `test` cover the frontend, `shared/` and `server/` (one package: `pnpm --filter @keeptrack/shared test`) · `pnpm test:e2e` (Playwright, `tests/e2e/`, against a bundled dev build in `dist-e2e/`; `E2E_DEV_SERVER=1`: against `pnpm dev`) · `pnpm test:e2e:server` (the same suite against the real server: front built in `dist-e2e-server/` with the mock off, one `mongod` 4.0 per run, one server and one database per worker, reset to the mock's seed before each test; `playwright.server.config.ts`) · `pnpm prettier`

## Conventions

**Before writing code, read [`doc/conventions.md`](doc/conventions.md), then every convention it lists whose "when to read" matches the task** (data fetching, hooks, forms, routing, MUI components, i18n, env, server).

Always:

- Formatting: no semicolons, single quotes, 120 char width
- Server state goes through TanStack Query; HTTP calls go through `http` — never call fetch from components. No axios.
- Forms: `FormContainer` + `Controlled*` fields + a yup schema
- Typography: semantic variants — `h1` page title, `h2` section, `h3` card title, `body1` text, `body2` + `color="text.secondary"` secondary text, `subtitle2` labels (a `<p>` via the theme, never a heading: a title takes an `h*` variant or `component`)
- Colors come from the theme palette; the logo colors (`palette.legacy`) are for the wordmark/splash only
- MUI 9: `slotProps` instead of `InputProps`/`PaperProps`/…, no system props outside `sx`
- All user-facing text needs `en` and `fr` keys
- Naming: no `Async` / `Sync` suffix on functions
