# Permissions and session

**When to read:** guarding a route, showing or hiding something by permission, or touching sign-in, sign-out or the session.

## Rules

- The frontend checks **permissions** (`Permission` in `shared/src/roles.ts`, held in `User.permissions`), never roles. The roles ↔ permissions derivation lives there too, used by `src/api/` and the server.
- In a component: `const { hasPermission } = usePermissions()`. Contextual rules (a client file's content, a document's owner) are named predicates written with their feature (`canReadClientContent(user, client)`), not inline conditions.
- Routes: a guarded group is a pathless `<RequirePermission permission="…" />` layout route in the feature's `RouteObject[]`. A refusal renders the 403 `ErrorPage` in place.
- Navigation links carry the same `permission` as their route (`useNavSections`); a section left empty is hidden.
- Hiding a control is for comfort only: the API enforces every permission.
- Account management guards against oneself: a manager cannot archive their own account nor remove their own `accounts.manage` (row not selectable, box disabled with a tooltip; `isPermissionLocked`, `getSelectableAccountIds` in `containers/Accounts/account-rules.ts`). The mock answers 400 to both; the server rule is in `doc/plan/backend.md` `[10]`.
- The signed-in user is kept in localStorage (`keeptrack.session`, `AuthProvider`) and refreshed once at startup by `GET /me` (`useCurrentUserRefresh`): rights changed on an account (permissions, archiving) show from the next app load or sign-in; the open app is not refreshed after editing one's own account. The server applies them by itself within `RECHECK_MINUTES` (see [server](server.md)); an archived account or a password changed elsewhere then answers 401.
- Account forms offer 5 permissions, described (`permissions.<permission>.label` / `.description`); `clientFiles.purge` is derived from `clientFiles.access` and has no box.
- Session expiry: every authenticated call goes through `withSession` (`http` does it, except sign-in: `withoutSession`, a refused password is not an expired session). A 401 opens the reconnection dialog, locked on the current user; concurrent calls wait for the same dialog and are replayed after sign-in. Cancel or "Sign out" signs out and goes to `/login`.
- Only an unauthenticated access to a protected URL (`ProtectedRoute`, no session on arrival) remembers the page for after sign-in; a sign-out (profile menu, reconnection dialog) leads to `/login` without one, so the next sign-in, maybe another user's, opens the dashboard.
- Never catch a 401 yourself.

## Example

```tsx
export const clientRoutes: RouteObject[] = [
  {
    path: 'clients',
    element: <RequirePermission permission="clientFiles.access" />,
    children: [{ index: true, element: <ClientListPage /> }],
  },
]

const PurgeLink = () => {
  const { t } = useTranslation()
  const { hasPermission } = usePermissions()

  if (!hasPermission('clientFiles.purge')) return null
  return <Button href={purgePaths.purge()}>{t('menus.purge')}</Button>
}
```

## Mock accounts

Seeded by the MSW mock (`src/api/mock/seed/accounts.ts`), password `ok`. `admin`: every permission; `intervenant`: `clientFiles.access` + `clientFiles.purge` + `clientFiles.readContent`, 3 blocked files; `saisie`: none (sees only the documents they wrote); `coordo`: `formTemplates.manage` + `reports.generate` + `accounts.manage` (plus an unknown role, kept on save); `desactive`: refused (disabled account). One purge candidate is active, the others archived. Profile menu (mock only) → "Simulate session expiry" expires the mock session and fires two calls; "Reset the mock data" restores the seed.

## Avoid

- `user.role === 'admin'` or any role name.
- A guard inside the page (`if (!hasPermission(…)) return <ErrorPage …/>`) instead of the route.
- `if (error.status === 401) navigate('/login')`.

## Source

KeepTrack decisions, step 0 (`doc/plan/step-0.md`, journal). `react-msal-auth` rejected (step 0.6).
