# KeepTrack coding conventions

Read this index before writing code, then every convention whose "when to read" matches the task. Short cross-cutting rules are in `CLAUDE.md`.

| Convention                                            | When to read                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [Structure](conventions/structure.md)                 | Creating a file, moving code, or importing from another folder of `src/` or another workspace package   |
| [Data fetching](conventions/data-fetching.md)         | Fetching, caching or mutating server data (`src/api/`, `useQuery`, `useMutation`, query keys)           |
| [Hooks](conventions/hooks.md)                         | Writing a component with state, effects or derived logic; writing or placing a custom hook or a context |
| [Forms](conventions/forms.md)                         | Writing a form, a form dialog, a yup schema or a `Controlled*` field                                    |
| [Routing and URL](conventions/routing.md)             | Adding a route or a page, navigating, reading route parameters, keeping list state in the URL           |
| [MUI components](conventions/mui-components.md)       | Rendering a link, a list, a table, a form section or an icon button; wrapping an MUI component; print   |
| [Internationalization](conventions/i18n.md)           | Adding user-facing text, translation keys, plurals, enum labels, or translating outside a component     |
| [Environment variables](conventions/env.md)           | Adding or reading a build-time setting (`import.meta.env`, `.env.*`)                                    |
| [Errors](conventions/errors.md)                       | Handling a failed query or mutation, showing an error, or throwing one                                  |
| [Permissions and session](conventions/permissions.md) | Guarding a route, showing something by permission, or touching sign-in, sign-out or the session         |
| [Toasts and dialogs](conventions/feedback.md)         | Confirming an action, opening a dialog, or telling the user that something succeeded or failed          |
| [E2E tests](conventions/playwright.md)                | Writing an end to end test with playwright                                                              |
| [Server](conventions/server.md)                       | Writing code in `server/`: a route, a Mongo read or write, an error, a setting, a test                  |
