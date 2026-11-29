# Data fetching

**When to read:** fetching, caching or mutating server data (`src/api/`, `useQuery`, `useMutation`, query keys).

## Rules

- HTTP goes through `http` (`src/api/http.ts`); it throws `HttpError`. Never `fetch` from a component. No axios.
  - `http.getBlob(path)` for a download (`{ blob, filename }` from `Content-Disposition`), saved with `downloadBlob` (`src/api/download-blob.ts`). Never a plain link to the API: errors and 401s would not be handled.
  - `http.upload(path, file, { onProgress, signal })` for a file: XHR, the only exception to `fetch` (no upload progress with `fetch`).
  - The session is the `KT-Auth` cookie (`httpOnly`, `SameSite=Strict`), sent with `credentials: 'include'`; no other credential (no CSRF token, no `Authorization` header).
- A domain is two modules: `src/api/<domain>-transform.ts`, pure (DTOs, conversions, key lists, decoding of the server's answers and errors; no `http`, TanStack, React, query keys or query client: lint-enforced), and `src/api/<domain>-api.ts` (request functions, hooks, cache invalidation, polling), which imports its `-transform.ts`. Logic that needs neither HTTP nor the cache goes in the `-transform.ts`, held to zero surviving mutants.
- Components never call `useQuery` / `useMutation`: one named hook per operation in the domain's `src/api/<domain>-api.ts`, named `use[Action][Resource]` (`useGetClient`, `useArchiveClients`).
- Hooks return the TanStack result as is. Callers destructure and rename, which keeps type narrowing (`data` is defined after an `isPending` check):
  `const { data: client, isPending: isClientPending, error: clientError } = useGetClient(clientId)`
- One query key factory per domain, `<domain>QueryKeys`, hierarchical, every entry `as const`, all in `src/api/query-keys.ts` (mutations invalidate other domains' keys; keys in the modules would import each other in cycles). Filters go into the key as a typed object, never as a query string.
- Pass TanStack's `signal` to `http` so superseded queries cancel.
- `enabled: false` (not a fake key) while a parameter is unknown.
- Mutations: `setQueryData` when the server returns the updated resource, otherwise `invalidateQueries` on the narrowest scope that is now stale. Not both on the same key. The map of what each mutation invalidates is in `doc/plan/step-2.md`.
- Get the client with `useQueryClient()` inside the hook.
- Non-critical follow-ups in `onSuccess` go in `try/catch` so the cache update still happens; await every async call.
- Global defaults (`main.tsx`): `staleTime` / `gcTime: Infinity`, no refetch on focus, no retry. Override per query only with a reason (e.g. `refetchInterval` for polling).
- A polled query that reveals changes made by others (the unread notifications) invalidates the lists they touch from its `queryFn` (`client` from the query context), comparing with the previous cached answer: with `staleTime: Infinity`, nothing else would refresh them.
- The default error type is `HttpError` (`src/@types/react-query.d.ts`): no per-hook `TError`.

### DTOs and the old server

- The wire format is the old Express API as is (`../KeepTrack/client/api`); what to fix there goes to `doc/plan/backend.md`.
- DTOs (`<Resource>Dto`) are exported by `src/api/<domain>-transform.ts` for `src/api/` only: nothing outside `src/api/` imports a `…Dto` type (lint-enforced). The `-transform.ts` converts them into the domain model of `src/types/` before data leaves `src/api/`: dates, enums (`'MANDATORY'` → `'mandatory'`), roles → permissions, the template's flat node list → grids and fields. Shared helpers in `src/api/dto.ts`.
- **No loss**: the old server's PUT replaces the whole stored document. Attributes the frontend does not model go into the resource's `passthrough` and are sent back unchanged (`passthroughOf`, `withoutReserved`). A conversion change needs its round-trip test (`*-transform.test.ts`).
- Days are `DateOnly` (`'YYYY-MM-DD'`, `src/types/date-only.ts`), timestamps are `Date`. Read a stored day as its UTC date part (`dateOnlyFromIso`), write UTC midnight (`dateOnlyToIso`). Field values in `values` are written as `'YYYY-MM-DD'`: the server turns date fields into timestamps.
- For a "creation date" template, the caller sets `documentDate` to `today()` (local day), not the server's UTC day.

### Server and fixtures

- The API is `server/`, in dev (`pnpm dev`, Vite proxy) as in E2E; no mock. A new endpoint gets its server route, with its test, in the same change (see [server](server.md)).
- Unit tests of `src/` convert the fixtures of `src/api/fixtures/` (templates, clients, accounts as the API sends them, fictitious), never `server/` code.

## Example

```ts
// src/api/client-transform.ts — pure: no http, no TanStack.
// Exported for src/api/ only: the storage shape never leaves it.
export interface ClientDto extends DtoRecord {
  id?: string
  createdOn?: string
  modifiedOn?: string
}

export const toClient = (dto: ClientDto): Client => ({
  id: String(dto.id),
  createdOn: toDate(String(dto.createdOn)),
  // …
})
```

```ts
// src/api/client-api.ts
import { toClient, type ClientDto } from './client-transform'

export const useGetClient = (clientId: string) =>
  useQuery({
    queryKey: clientQueryKeys.item(clientId),
    queryFn: async ({ signal }) => toClient(await http.get<ClientDto>(`/client-files/${clientId}`, { signal })),
    throwOnError: isPageError,
  })

export const useArchiveClients = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (clientIds: string[]) => http.post<void>('/client-files/archive', clientIds),
    meta: { success: 'clients.archived' },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clientQueryKeys.lists() }),
  })
}
```

## Avoid

- Returning a tuple (`[data, isLoading, error]`): it loses narrowing, `isFetching` and `refetch`.
- Inline keys (`['client', id]`) or a second key factory for the same domain.
- `queryKey: ['clients', searchParams.toString()]`.
- A module-level `QueryClient` inside hooks.
- Raw DTOs (ISO strings for dates, `'DRAFT'`, roles) reaching components, or a `…Dto` type imported outside `src/api/`.
- A conversion or a decoding written inside a hook or a request function: it belongs in the `-transform.ts`.
- A conversion that keeps only the attributes it knows: the next PUT erases the others.
- `new Date('2024-03-01')` for a day: it is UTC midnight, the previous day west of Greenwich. Use `DateOnly`.

## Source

Adapted from `react-tanstack-query` and `react-custom-hook-extraction` (continuousai catalog). Deviations: see `doc/plan/step-0.6.md` and `doc/plan/step-2.md` (journals).
