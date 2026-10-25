# Routing and URL

**When to read:** adding a route or a page, navigating, reading route parameters, or keeping list state (filters, pagination) in the URL.

## Rules

### Routes

- react-router 8 in data mode (`createBrowserRouter`), no `loader`: TanStack Query is the only cache.
- Each feature exports a `RouteObject[]`, assembled by `src/containers/Router.tsx`. No descendant `<Routes>`: they lose `errorElement` and `lazy`.
- Layouts, providers and permission guards are pathless parent routes that render `<Outlet />`.
- An unknown route renders the 404 `ErrorPage` in place. No catch-all redirect.
- Heavy pages (form template editor…) load with the route's `lazy`.
- Tabs of a page are child routes of that page (`/clients/:clientId/notes | documents | files`): the page renders the tabs (`Tab` with `href`, `value` from the pathname) and an `<Outlet />`; each tab is `lazy`. An index route without content redirects to the first tab with `<Navigate replace state={location.state} />` so the caller's `from` goes along; a tab link carries the page's own `location.state` for the same reason.
- Read a parameter with `useRouteParam('clientId')`, which throws if the route does not declare it. No `if (!id) return null`, no `id!`.
- A page reads its own parameters: never pass them down from a router component as props.
- Edit forms that can be left dirty ask before leaving: `confirmLeave` on `FormContainer` / `TemplateForm` (`useBlocker` + `useConfirmDialog`, through `useLeaveConfirmation`). A save that navigates away is not blocked.

### Paths and navigation

- Each feature exports a path builder in `containers/<Feature>/<feature>-paths.ts` (`clientPaths.detail(clientId)`): a plain module without imports, the only file of a container that other folders may import (see [structure](structure.md)). Every link and `navigate` uses it: no path literal, neither absolute (`'/clients/' + id`) nor relative (`'..'`).
- Links: `href` on the MUI component (`Button`, `ListItemButton`, `Link`…), routed through the theme's `LinkComponent` (see [mui-components](mui-components.md)). `useNavigate()` only after an action (save, delete).
- No `window.location` to read the URL, navigate or refresh data (invalidate the query instead). Only exception: "Reload" on the error page.

### Back navigation

- A page with a "back" button returns where its caller was, filters included, through the location state, never a `?backTo=` parameter nor `navigate(-1)`.
- The calling page puts `state={fromHere}` on its links (`const fromHere = useFromHere()`, `src/hooks/useBackPath.ts`; MUI links accept `state`, see [mui-components](mui-components.md)).
- The target reads `const { backPath, backState, fromState } = useBackPath(fallback)`: `backPath` is the caller's path, or `fallback` after a direct link or in a new tab. The back link or navigation carries `backState`: the caller's own state, saved in `from` by `useFromHere`, so the caller's "back" survives the round trip (list → file tab → document → tab → list). When it hands over to another page that must keep the same "back" (detail → edit → detail after the save), it forwards `fromState` as that page's state.

### List state in the URL

- Filters and pagination live in the URL only, never in a parallel `useState`.
- Their shape is a yup schema (`<name>-filters-schema.ts`) with defaults, read and written by `useUrlFilters(schema)` (`src/hooks/`): a missing or invalid value falls back to its default, `setFilters(patch)` replaces the history entry and removes the keys left at their default.
- If you write by hand: a fresh copy, `setSearchParams((previous) => { const next = new URLSearchParams(previous); … return next }, { replace: true })`.
- A search field is not bound to the URL directly: successive `setSearchParams` calls do not chain, fast typing loses characters. `useDebouncedInput(value, onCommit, 300)` keeps the typed text and commits it once the typing pauses.
- A change of filter goes back to page 1.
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

// containers/Clients/ClientListPage.tsx
const fromHere = useFromHere()
<Link href={clientPaths.detail(client.id)} state={fromHere}>{firstName}</Link>

// containers/Clients/ClientPage.tsx
const ClientPage = () => {
  const clientId = useRouteParam('clientId')
  const { backPath, fromState } = useBackPath(clientPaths.list())
  const { data: client, isPending } = useGetClient(clientId)
  // …
  return (
    <>
      <Button href={backPath}>{t('common.back')}</Button>
      <Button href={clientPaths.edit(clientId)} state={fromState}>
        {t('common.edit')}
      </Button>
    </>
  )
}
```

## Avoid

- `<Route path="/clients/*" element={<ClientsRouter />} />` with `<Routes>` inside.
- `<Route path="*" element={<Navigate to="/" />} />`.
- `component={RouterLink} to=…` on MUI components.
- `searchParams.set(…); setSearchParams(searchParams)` (mutating the read-only object).
- `window.location.href = …`, `window.location.reload()` to refresh data.
- `?backTo=` in links, `navigate(-1)` for a back button.
- `value={filters.search}` + `onChange={(e) => setFilters({ search: e.target.value })}` on a search field.

## Source

Adapted from `react-routing` and `react-url-navigation` (continuousai catalog). Deviations: see `doc/plan/step-0.6.md` (journal).
