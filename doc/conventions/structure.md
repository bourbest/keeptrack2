# Structure and module boundaries

**When to read:** creating a file, moving code, or importing from another folder of `src/` or another workspace package.

## Rules

### Workspace packages

pnpm workspace (`pnpm-workspace.yaml`, tool versions in its `catalog`). Root scripts `check`, `lint`, `test`, `build` cover the three packages.

| Package                         | Holds                                                                                                 |
| ------------------------------- | ----------------------------------------------------------------------------------------------------- |
| root (`src/`)                   | The frontend                                                                                          |
| `shared/` (`@keeptrack/shared`) | Pure TypeScript run by the frontend and the server: values validation, roles ↔ permissions, constants |
| `server/` (`@keeptrack/server`) | The API, served with the frontend build (layout: [server](server.md))                                 |

- `shared/` is imported by module, as TypeScript source (`exports` `./*` → `./src/*.ts`, no build): `import { ROLES } from '@keeptrack/shared/roles'`.
- `shared/` sees neither the DOM nor Node (`lib: ESNext`, no `types`): a host global it needs is declared in `shared/src/globals.d.ts`. No React, no dependency.
- Code goes to `shared/` only when the frontend and the server must agree (a rule, a constant of the stored data). DTOs and domain models stay in the frontend; the server keeps its own zod schemas.

### Folders of `src/`

| Folder                    | Holds                                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `containers/<Feature>/`   | Pages, `<feature>-routes.tsx` (`RouteObject[]`), `<feature>-paths.ts` (path builder); single-page parts in `components/` |
| `containers/Router.tsx`   | Assembles every `*-routes.tsx`. Nothing else sits at the root of `containers/`                                           |
| `components/<Technical>/` | Domain-free building blocks: `Form`, `Dialog`, `Error`, `Layout`, `Auth`, `Table`                                        |
| `components/<Domain>/`    | Domain UI shared by several containers, singular name (`Client`, `Document`)                                             |
| `form-engine/`            | Dynamic forms: internal types, tree walking, schema and defaults generation, entry / read-only / print rendering         |
| `api/`                    | `<domain>-transform.ts` (DTOs, conversions: pure), `<domain>-api.ts` (HTTP, hooks), `query-keys.ts`, `http`, `fixtures/` |
| `types/`                  | Domain models (`Client`, `FormTemplate` and its control tree…)                                                           |
| `errors/`                 | Error types and their text: `HttpError`, `TranslatedError`, `describeError`                                              |
| `hooks/`                  | Generic hooks (`useRouteParam`)                                                                                          |
| `contexts/`, `providers/` | React contexts and their providers                                                                                       |
| `theme/`, `i18n/`         | MUI theme, i18next setup                                                                                                 |

- A component used by one container lives in that container. At its **2nd consumer** it moves to `components/<Domain>/`. A container never imports another container.
- The form engine makes no API call: template, values and `onSubmit` come through props. The template editor is a container (`containers/FormTemplates/`): tree walking belongs to the engine, tree editing to the editor.
- `form-engine/` contents: `template-fields.ts` (tree walking, value paths), `template-schema.ts` / `template-defaults.ts` (pure TS, tested on the template fixtures), `TemplateForm` (entry), `TemplateView` (read-only and print), one component per rendering part (`TemplateGrids`, `TemplateFieldInput`, `TemplateFieldView`, `AddressInput`, `TemplateTable`…), `HtmlContent` (the only HTML injection, through DOMPurify). Its tests may import `api/form-template-transform.ts` to convert the template fixtures (`api/fixtures/`); its code may not.
- `types/` holds the domain models, persisted data included (the control tree). `form-engine/` keeps only its internal types. DTOs never leave `api/` (see [data-fetching](data-fetching.md)).

### Boundaries

Enforced by `import-js/no-restricted-paths` (eslint-plugin-import-x run by oxlint) and `import/no-cycle` (`oxlint.config.ts`).

| From                                                                  | Must not import                                                                   |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `containers/X`                                                        | `containers/Y`, except `*-paths.ts`                                               |
| `components/`, `hooks/`, `providers/`, `contexts/`, `theme/`, `i18n/` | `containers/`, except `*-paths.ts`                                                |
| `form-engine/`                                                        | `containers/`, `api/`, `components/<Domain>/` (`Form`, `Dialog`, `Error` allowed) |
| `components/Form`, `Dialog`, `Error`, `Layout`, `Auth`, `Table`       | `form-engine/`, `components/<Domain>/`                                            |
| `api/`                                                                | `containers/`, `components/`, `form-engine/`                                      |
| `api/*-transform.ts`                                                  | `http`, `session`, `query-keys`, `query-client`, `download-blob`, `*-api.ts`      |
| `types/`, `errors/`                                                   | anything else in `src/` (`shared/` allowed)                                       |
| `shared/`                                                             | `src/`, `server/` (a leaf)                                                        |
| `src/`                                                                | `server/` (HTTP only)                                                             |
| `server/`                                                             | `src/` (move pure code to `shared/`)                                              |
| `server/src/` but `testing/` and `*.test.ts`                          | `server/src/testing/` (test infrastructure, seed: kept out of the bundle)         |
| `src/`, `shared/`, `server/`                                          | `tests/`                                                                          |

A lint error on these rules means the code is in the wrong place: move it, never disable the rule.

`tests/e2e/` is outside these zones: `tests/e2e/server/` imports `server/` (`buildApp`, initdb, the seed) to start a worker's server and load the seed into its database (see [playwright](playwright.md)).

## Example

```
containers/Clients/client-paths.ts         ← imported by Layout's navigation and other containers
containers/Clients/client-routes.tsx       ← imported by Router.tsx only
containers/Clients/ClientPage.tsx
containers/Clients/components/ClientHeader.tsx   ← used by ClientPage only
components/Client/ClientFullName.tsx       ← used by Clients and Dashboard
```

## Avoid

- `import ClientLinkForm from '@src/containers/Clients/components/ClientLinkForm'` from `containers/Accounts/`.
- Importing `*-routes.tsx` for its paths: it pulls the pages and creates cycles.
- A `src/shared/` or `src/common/` folder: that is `components/` (the `shared/` package is for code the server runs too).
- `// oxlint-disable-next-line import-js/no-restricted-paths`.

## Source

KeepTrack-specific (step 1; workspace packages: step 12.1). Decisions: see `doc/plan/step-1.md` (journal) and `doc/plan/step-12.md`.
