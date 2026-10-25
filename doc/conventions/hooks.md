# Hooks

**When to read:** writing a component with state, effects or derived logic; writing or placing a custom hook or a context.

## Rules

- A component calls a few hooks, then returns JSX.
- Extract a hook when a block of logic can be described in one sentence ("manages the selection"), when it is reused, or when the component has more than ~50 lines before its `return`.
- Every `useEffect` with a cleanup or async work lives in a named hook, one hook per concern.
- `useState` calls that always change together belong in one hook.
- Placement:
  - hooks used by a single component: `Component-hooks.ts` next to `Component.tsx`, named exports;
  - generic reusable hooks: their own `useX.ts`, in `src/hooks/` (`useRouteParam`), or next to the building block they serve (`components/Form/useFieldError`, `components/Dialog/useConfirmDialog`);
  - query / mutation hooks: `src/api/` (see [data-fetching](data-fetching.md)).
- Naming: `use` + domain noun + optional verb (`useClientSelection`, `useNavSections`).
- A context is exposed through a hook that throws outside its provider (`useAuth`). Never export the raw context to consumers.
- Callbacks returned by a hook are wrapped in `useCallback`. A context value is wrapped in `useMemo`.
- `useMemo` is for expensive computations and stable references, not for a boolean or a string concatenation.
- Data hooks and display hooks (DataGrid columns…) stay separate.

## Example

```ts
// containers/Clients/ClientListPage-hooks.ts
export const useClientSelection = (clients: Client[] = []) => {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())

  const toggle = useCallback((clientId: string) => {
    setSelectedIds((previous) => {
      const next = new Set(previous)
      if (!next.delete(clientId)) next.add(clientId)
      return next
    })
  }, [])

  const clear = useCallback(() => setSelectedIds(new Set()), [])

  return { selectedIds, isAllSelected: clients.length > 0 && selectedIds.size === clients.length, toggle, clear }
}
```

```tsx
// containers/Clients/ClientListPage.tsx
const ClientListPage = () => {
  const filters = useClientFilters()
  const { data: clients, isPending } = useGetClients(filters.values)
  const selection = useClientSelection(clients)
  // …JSX
}
```

## Avoid

- `useEffect(() => { const timer = setInterval(…); return () => clearInterval(timer) }, [])` inline in a page.
- `export const useX = () => use(XContext)` without the null check.
- A hook that both fetches and builds columns.

## Source

Adapted from `react-custom-hook-extraction` (continuousai catalog). Deviations: see `doc/plan/step-0.6.md` (journal).
