# Errors

**When to read:** handling a failed query or mutation, showing an error, or throwing one.

## Rules

- Error types live in `src/errors/`. `http` throws `HttpError` (`status` undefined when no response arrived). `describeError(error, t)` turns anything thrown into a title and a message; never build error text by hand.
- Where an error shows depends on what failed:

  | Failure                                | Shown as                                                                   |
  | -------------------------------------- | -------------------------------------------------------------------------- |
  | Unknown route                          | `ErrorPage` (404), in place                                                |
  | Missing permission                     | `RequirePermission` → `ErrorPage` (403), in place                          |
  | 403 / 404 of the page's main query     | `throwOnError: isPageError` → route `errorElement` → `ErrorPage`, in place |
  | 5xx / network error of a query         | `ErrorAlert` in the page, `onRetry={refetch}`                              |
  | Form submit                            | thrown from `onSubmit`, shown inline by `FormContainer`                    |
  | Mutation outside a form (button, menu) | error toast from the `MutationCache`                                       |
  | 401 anywhere                           | reconnection dialog, call replayed (see [permissions](permissions.md))     |
  | Render error                           | route `errorElement` inside the shell; `AppErrorBoundary` above it         |

- "In place" means the URL is kept and the shell stays: no redirect, no `/error` route. The router clears the error on the next navigation; `RouteErrorPage` also resets TanStack's error boundary so the query refetches when the page is reopened.
- A mutation called from a form's `onSubmit` sets `meta: { inlineError: true }` so its error is not toasted twice.
- An error with a translatable message: `throw new TranslatedError('area.key', values)`. Tied to one form field: `TranslatedFieldError(field, key, values)` (see [forms](forms.md)).
- `ErrorPage` offers "Reload" only when reloading can help (5xx, network, render error), never for a 403 / 404.

## Example

```ts
// src/api/client-api.ts
export const useGetClient = (clientId: string) =>
  useQuery({
    queryKey: clientQueryKeys.item(clientId),
    queryFn: ({ signal }) => getClient(clientId, signal),
    throwOnError: isPageError,
  })
```

```tsx
// containers/Clients/ClientPage.tsx
const { data: client, isPending, error, refetch } = useGetClient(clientId)
if (error) return <ErrorAlert error={error} withTitle onRetry={() => void refetch()} />
```

## Avoid

- `navigate('/error/403')` or a redirect to the home page on a refusal.
- `throwOnError: true`: a 5xx would replace the page instead of offering "Retry".
- `catch` blocks that swallow an error to show a toast by hand.
- Checking `error.message` text; check `status` or the error class.

## Source

KeepTrack decisions, step 0 (`doc/plan/step-0.md`, journal): error page in place, reconnection dialog, single toast.
