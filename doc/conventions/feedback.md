# Toasts and dialogs

**When to read:** confirming an action, opening a dialog, or telling the user that something succeeded or failed.

## Rules

### Toasts

- One toast at a time, message only; a new one replaces the current (`SnackbarHost`).
- A mutation's success toast is `meta: { success: 'area.key' }` (an i18n key, translated when shown). Its error toast is automatic for mutations outside a form; a form's mutation sets `meta: { inlineError: true }`.
- A batch mutation (its variables are an array of ids) gives `count` to its success message: write `key_one` / `key_other` ("3 files archived"). Bind the hook to its parent id (`useUnblockFiles(accountId)`) so that the variables stay the array. When the server decides what the batch held (the purge), `meta: { countResult: true }` counts the result (an array) instead.
- A form's success toast is `FormContainer`'s `successMessage`: its mutation leaves `meta.success` unset.
- Other cases: `showSnackbar(message, severity)` from `@src/providers/snackbar`, callable outside React.
- Toasts are for outcomes, not for errors that block a page or a form (see [errors](errors.md)).

### Dialogs

- `useConfirmDialog()` resolves `true` / `false`; `destructive: true` for irreversible actions.
- `useFormDialog()` for a form in a dialog; resolves the submitted values, `undefined` on cancel.
- Anything else: `useOpenDialog()` with a render function receiving `close`. `dismissible: false` when a click on the backdrop must not cancel (the reconnection dialog, a dialog that is sending files), `maxWidth` for a wider one (`sm` by default).
- Dialogs render outside the router (`DialogProvider` sits above it): no router hook inside a dialog. A dialog that leads elsewhere resolves the choice and its caller navigates.
- No dialog state (`open`, `setOpen`) in pages: the promise-based hooks own it.

## Example

```ts
export const useArchiveClient = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: archiveClient,
    meta: { success: 'clients.archived' },
    onSuccess: (client) => queryClient.setQueryData(clientQueryKeys.item(client.id), client),
  })
}
```

```tsx
const confirm = useConfirmDialog()
const { mutate: archive } = useArchiveClient()

const onArchive = async () => {
  if (await confirm({ title: t('clients.archiveTitle'), destructive: true })) archive(client.id)
}
```

## Avoid

- `onSuccess: () => showSnackbar(t('…'))` in a mutation hook: use `meta.success`.
- `onError` toasts in hooks or components: the `MutationCache` already shows them.
- `const [open, setOpen] = useState(false)` + `<Dialog open={open}>` for a confirmation.

## Source

KeepTrack decisions, step 0 (`doc/plan/step-0.md`, journal): single toast, home-made `SnackbarProvider` (now `SnackbarHost` + store), no notistack / sonner.
