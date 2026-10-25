# Structure and module boundaries

**When to read:** creating a file, moving code, or importing from another folder of `src/`.

## Rules

### Folders

| Folder                    | Holds                                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `containers/<Feature>/`   | Pages, `<feature>-routes.tsx` (`RouteObject[]`), `<feature>-paths.ts` (path builder); single-page parts in `components/` |
| `containers/Router.tsx`   | Assembles every `*-routes.tsx`. Nothing else sits at the root of `containers/`                                           |
| `components/<Technical>/` | Domain-free building blocks: `Form`, `Dialog`, `Error`, `Layout`, `Auth`                                                 |
| `components/<Domain>/`    | Domain UI shared by several containers, singular name (`Client`, `Document`)                                             |
| `form-engine/`            | Dynamic forms: internal types, tree walking, schema and defaults generation, entry / read-only / print rendering         |
| `api/`                    | `<domain>-api.ts` (DTOs, transformation, query and mutation hooks), `query-keys.ts`, `http`, MSW mock (`mock/`)          |
| `types/`                  | Domain models (`Client`, `FormTemplate` and its control tree…)                                                           |
| `errors/`                 | Error types and their text: `HttpError`, `TranslatedError`, `describeError`                                              |
| `hooks/`                  | Generic hooks (`useRouteParam`)                                                                                          |
| `contexts/`, `providers/` | React contexts and their providers                                                                                       |
| `theme/`, `i18n/`         | MUI theme, i18next setup                                                                                                 |

- A component used by one container lives in that container. At its **2nd consumer** it moves to `components/<Domain>/`. A container never imports another container.
- The form engine makes no API call: template, values and `onSubmit` come through props. The template editor is a container (`containers/FormTemplates/`): tree walking belongs to the engine, tree editing to the editor.
- `form-engine/` contents: `template-fields.ts` (tree walking, value paths), `template-schema.ts` / `template-defaults.ts` (pure TS, tested on the seed templates), `TemplateForm` (entry), `TemplateView` (read-only and print), one component per rendering part (`TemplateGrids`, `TemplateFieldInput`, `TemplateFieldView`, `AddressInput`, `TemplateTable`…), `HtmlContent` (the only HTML injection, through DOMPurify). Its tests may import `api/` to convert the seed templates; its code may not.
- `types/` holds the domain models, persisted data included (the control tree). `form-engine/` keeps only its internal types. DTOs never leave their `api/<domain>-api.ts` (see [data-fetching](data-fetching.md)).

### Boundaries

Enforced by `import-js/no-restricted-paths` (eslint-plugin-import-x run by oxlint) and `import/no-cycle` (`oxlint.config.ts`).

| From                                                                  | Must not import                                                                   |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `containers/X`                                                        | `containers/Y`, except `*-paths.ts`                                               |
| `components/`, `hooks/`, `providers/`, `contexts/`, `theme/`, `i18n/` | `containers/`, except `*-paths.ts`                                                |
| `form-engine/`                                                        | `containers/`, `api/`, `components/<Domain>/` (`Form`, `Dialog`, `Error` allowed) |
| `components/Form`, `Dialog`, `Error`, `Layout`, `Auth`                | `form-engine/`, `components/<Domain>/`                                            |
| `api/`                                                                | `containers/`, `components/`, `form-engine/`                                      |
| `types/`, `errors/`                                                   | anything outside their own folder                                                 |

A lint error on these rules means the code is in the wrong place: move it, never disable the rule.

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
- A `shared/` or `common/` folder: that is `components/`.
- `// oxlint-disable-next-line import-js/no-restricted-paths`.

## Source

KeepTrack-specific (step 1). Decisions: see `doc/plan/step-1.md` (journal).
