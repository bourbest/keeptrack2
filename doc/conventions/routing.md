# Routing and URL

**When to read:** adding a route or a page, navigating, reading route parameters, or keeping list state (filters, pagination) in the URL.

## Rules

### Routes

- react-router 8 in data mode (`createBrowserRouter`), no `loader`: TanStack Query is the only cache.
- Each feature exports a `RouteObject[]`, assembled by `src/containers/Router.tsx`. No descendant `<Routes>`: they lose `errorElement` and `lazy`.
- Layouts, providers and permission guards are pathless parent routes that render `<Outlet />`.
- An unknown route renders the 404 `ErrorPage` in place. No catch-all redirect.
- Heavy pages (form template editor…) load with the route's `lazy`.
- Read a parameter with `useRouteParam('clientId')`, which throws if the route does not declare it. No `if (!id) return null`, no `id!`.
- A page reads its own parameters: never pass them down from a router component as props.
- `useBlocker` on edit forms that can be left dirty, confirmed with `useConfirmDialog`.

### Paths and navigation

- Each feature exports a path builder in `containers/<Feature>/<feature>-paths.ts` (`clientPaths.detail(clientId)`): a plain module without imports, the only file of a container that other folders may import (see [structure](structure.md)). Every link and `navigate` uses it: no path literal, neither absolute (`'/clients/' + id`) nor relative (`'..'`).
- Links: `href` on the MUI component (`Button`, `ListItemButton`, `Link`…), routed through the theme's `LinkComponent` (see [mui-components](mui-components.md)). `useNavigate()` only after an action (save, delete).
- No `window.location` to read the URL, navigate or refresh data (invalidate the query instead). Only exception: "Reload" on the error page.

### List state in the URL

- Filters and pagination live in the URL only, never in a parallel `useState`.
- Their shape is a yup schema (`<name>-filters-schema.ts`) with defaults; values are parsed from `useSearchParams` in a `useMemo`.
- Write with a fresh copy: `setSearchParams((previous) => { const next = new URLSearchParams(previous); … return next }, { replace: true })`. Delete keys that are null or equal to their default.
- No `encodeURIComponent` before `set`: `URLSearchParams` already encodes.
- Query hooks receive the typed filters object, not the `URLSearchParams`.

## Example

```tsx
// containers/Clients/client-paths.ts
export const clientPaths = {
  list: () => '/clients',
  detail: (clientId: string) => `/clients/${clientId}`,
  edit: (clientId: string) => `/clients/${clientId}/edit`,
}

// containers/Clients/client-routes.tsx
export const clientRoutes: RouteObject[] = [
  {
    path: 'clients',
    element: <RequirePermission permission="clientFiles.access" />,
    children: [
      { index: true, element: <ClientListPage /> },
      { path: ':clientId', element: <ClientPage /> },
      { path: ':clientId/edit', element: <EditClientPage /> },
    ],
  },
]

// containers/Clients/ClientPage.tsx
const ClientPage = () => {
  const clientId = useRouteParam('clientId')
  const { data: client, isPending } = useGetClient(clientId)
  // …
  return <Button href={clientPaths.edit(clientId)}>{t('common.edit')}</Button>
}
```

## Avoid

- `<Route path="/clients/*" element={<ClientsRouter />} />` with `<Routes>` inside.
- `<Route path="*" element={<Navigate to="/" />} />`.
- `component={RouterLink} to=…` on MUI components.
- `searchParams.set(…); setSearchParams(searchParams)` (mutating the read-only object).
- `window.location.href = …`, `window.location.reload()` to refresh data.

## Source

Adapted from `react-routing` and `react-url-navigation` (continuousai catalog). Deviations: see `doc/plan/step-0.6.md` (journal).
