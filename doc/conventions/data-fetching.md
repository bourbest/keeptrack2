# Data fetching

**When to read:** fetching, caching or mutating server data (`src/api/`, `useQuery`, `useMutation`, query keys).

## Rules

- HTTP goes through `http` (`src/api/http.ts`); it throws `HttpError`. Never `fetch` from a component. No axios.
- Components never call `useQuery` / `useMutation`: one named hook per operation in the domain's `src/api/<domain>-api.ts`, named `use[Action][Resource]` (`useGetClient`, `useArchiveClient`).
- Hooks return the TanStack result as is. Callers destructure and rename, which keeps type narrowing (`data` is defined after an `isPending` check):
  `const { data: client, isPending: isClientPending, error: clientError } = useGetClient(clientId)`
- One query key factory per domain, `<domain>QueryKeys`, hierarchical, every entry `as const`. Filters go into the key as a typed object, never as a query string.
- Pass TanStack's `signal` to `http` so superseded queries cancel.
- `enabled: false` (not a fake key) while a parameter is unknown.
- Mutations: `setQueryData` when the server returns the updated resource, otherwise `invalidateQueries` on the narrowest scope that is now stale. Not both on the same key.
- Get the client with `useQueryClient()` inside the hook.
- Non-critical follow-ups in `onSuccess` go in `try/catch` so the cache update still happens; await every async call.
- DTOs (`<Resource>Dto`) are private to `src/api/<domain>-api.ts`, never exported. The API module transforms them into the domain model of `src/types/` before data leaves `src/api/`: `_id` → `id`, dates, enums. Mocks produce DTOs, so the transformation runs from day one.
- Global defaults (`main.tsx`): `staleTime` / `gcTime: Infinity`, no refetch on focus, no retry. Override per query only with a reason (e.g. `refetchInterval` for polling).
- The default error type is `HttpError` (`src/@types/react-query.d.ts`): no per-hook `TError`.

## Example

```ts
// src/api/client-api.ts
export const clientQueryKeys = {
  all: ['clients'] as const,
  lists: () => [...clientQueryKeys.all, 'list'] as const,
  list: (filters: ClientFilters) => [...clientQueryKeys.lists(), filters] as const,
  item: (clientId: string) => [...clientQueryKeys.all, 'item', clientId] as const,
}

// Not exported: the storage shape stays in the API module.
type ClientDto = Omit<Client, 'id' | 'birthDate'> & { _id: string; birthDate: string }

const toClient = ({ _id, birthDate, ...rest }: ClientDto): Client => ({
  ...rest,
  id: _id,
  birthDate: parseISO(birthDate),
})

const getClient = async (clientId: string, signal: AbortSignal) =>
  toClient(await http.get<ClientDto>(`/clients/${clientId}`, { signal }))

export const useGetClient = (clientId: string) =>
  useQuery({ queryKey: clientQueryKeys.item(clientId), queryFn: ({ signal }) => getClient(clientId, signal) })

export const useArchiveClient = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (clientId: string) => http.post<ClientDto>(`/clients/${clientId}/archive`).then(toClient),
    onSuccess: (client) => {
      queryClient.setQueryData(clientQueryKeys.item(client.id), client)
      void queryClient.invalidateQueries({ queryKey: clientQueryKeys.lists() })
    },
  })
}
```

## Avoid

- Returning a tuple (`[data, isLoading, error]`): it loses narrowing, `isFetching` and `refetch`.
- Inline keys (`['client', id]`) or a second key factory for the same domain.
- `queryKey: ['clients', searchParams.toString()]`.
- A module-level `QueryClient` inside hooks.
- Raw DTOs (`_id`, ISO strings for dates) reaching components, or an exported `…Dto` type.

## Source

Adapted from `react-tanstack-query` and `react-custom-hook-extraction` (continuousai catalog). Deviations: see `doc/plan/step-0.6.md` (journal).
