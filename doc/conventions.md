# KeepTrack coding conventions

Read this index before writing code, then every convention whose "when to read" matches the task. Short cross-cutting rules are in `CLAUDE.md`.

| Convention                                            | When to read                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [Structure](conventions/structure.md)                 | Creating a file, moving code, or importing from another folder of `src/`                                |
| [Data fetching](conventions/data-fetching.md)         | Fetching, caching or mutating server data (`src/api/`, `useQuery`, `useMutation`, query keys)           |
| [Hooks](conventions/hooks.md)                         | Writing a component with state, effects or derived logic; writing or placing a custom hook or a context |
| [Forms](conventions/forms.md)                         | Writing a form, a form dialog, a yup schema or a `Controlled*` field                                    |
| [Routing and URL](conventions/routing.md)             | Adding a route or a page, navigating, reading route parameters, keeping list state in the URL           |
| [MUI components](conventions/mui-components.md)       | Rendering a link with an MUI component, wrapping an MUI button, or styling a page for print             |
| [Internationalization](conventions/i18n.md)           | Adding user-facing text, translation keys, plurals, enum labels, or translating outside a component     |
| [Environment variables](conventions/env.md)           | Adding or reading a build-time setting (`import.meta.env`, `.env.*`)                                    |
| [Errors](conventions/errors.md)                       | Handling a failed query or mutation, showing an error, or throwing one                                  |
| [Permissions and session](conventions/permissions.md) | Guarding a route, showing something by permission, or touching sign-in, sign-out or the session         |
| [Toasts and dialogs](conventions/feedback.md)         | Confirming an action, opening a dialog, or telling the user that something succeeded or failed          |

Each convention is adapted from the team catalog (continuousai); the reasons behind each deviation are in the step journals (`doc/plan/step-0.6.md`).
