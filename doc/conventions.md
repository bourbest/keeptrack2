# KeepTrack coding conventions

Read this index before writing code, then every convention whose "when to read" matches the task. Short cross-cutting rules are in `CLAUDE.md`.

| Convention                                      | When to read                                                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [Data fetching](conventions/data-fetching.md)   | Fetching, caching or mutating server data (`src/api/`, `useQuery`, `useMutation`, query keys)           |
| [Hooks](conventions/hooks.md)                   | Writing a component with state, effects or derived logic; writing or placing a custom hook or a context |
| [Forms](conventions/forms.md)                   | Writing a form, a form dialog, a yup schema or a `Controlled*` field                                    |
| [Routing and URL](conventions/routing.md)       | Adding a route or a page, navigating, reading route parameters, keeping list state in the URL           |
| [MUI components](conventions/mui-components.md) | Rendering a link with an MUI component, or wrapping an MUI button                                       |
| [Internationalization](conventions/i18n.md)     | Adding user-facing text, translation keys, plurals, enum labels, or translating outside a component     |
| [Environment variables](conventions/env.md)     | Adding or reading a build-time setting (`import.meta.env`, `.env.*`)                                    |

Each convention is adapted from the team catalog (continuousai); the reasons behind each deviation are in `plan.md` (decision journal).
