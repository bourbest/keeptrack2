# Forms

**When to read:** writing a form, a form dialog, a yup schema or a `Controlled*` field.

## Rules

### Container

- A form is a `FormContainer` (or `useFormDialog` for a dialog) with a yup schema and `Controlled*` fields received from its render prop.
- Validation runs `onTouched` by default (on blur, then on every change), like the old app. Override with `mode` only with a reason.
- Default values come from the schema (`schema.getDefault()`). Pass `defaultValues` only for edit forms, from the loaded data, and render the form once that data is there.
- To show an error, throw from `onSubmit`; use `TranslatedError` for an i18n key. The container shows it above the actions. No `errors.root`.
- A server refusal tied to one field (the current password) is a `TranslatedFieldError(field, key)`, thrown by the API hook: the container shows it on that field and focuses it; a form without that field shows it above the actions.
- A field the failed submit cannot focus (in another tab, an unselected panel) is revealed in `onInvalid(errors, form)`: switch to its tab or select its node (the template editor).
- Success toast: `successMessage`, or `false` for none.
- `onCancel` receives the form (`form.formState.isDirty` to confirm first); `cancelLabel` renames the button ("Reset").
- A form that stays on its page after a save for the next entry (quick entry) is keyed by an entry counter: the parent bumps it after the save or a reset, and the form remounts from its defaults. No `reset()` by hand.
- `confirmLeave` on edit pages that can be left dirty: a confirmation before leaving, not while a save navigates away (see [routing](routing.md)). Not in dialogs: they render outside the router, and `useBlocker` needs it (`FormContainer` renders its `LeaveConfirmation` only with `confirmLeave`).

### Schemas

- One schema per form in `<name>-schema.ts`, next to the component. Import from `yup`.
- A constant when it has no parameter, a factory (`getXSchema(params)`) otherwise. The caller memoizes a factory's result (`useMemo`), since the container rebuilds its resolver when the schema changes.
- Export the form type: `export type XSchemaType = yup.InferType<typeof xSchema>`.
- Every field has a `.default()`.
- Messages are i18n references (`src/i18n/yup-locale.ts`), translated where they are displayed (`useFieldError`). For a custom message pass a `ValidationMessage` (`{ key: 'clients.errors.x' }`), not a translated string.
- Conditional rules with `.when()`. Cross-field and external checks with `.test()` + `ref('field')` / `ref('$variable')`; pass `$` variables through the container's `context` prop, with a typed context interface at the top of the schema file.
- A cross-field rule re-checks the dependent field when its source changes: `useDependentValidation(form, source, dependent)` in the component holding the fields (confirmation after the password, end after the start).
- The schema validates. Visibility and disabled states are computed in the component.
- Reusable extensions (`emptyToNull`, `dateOnly`…) are added with `addMethod` in a shared module when first needed.

### Fields

- Inside a form, only `Controlled*` fields (`src/components/Form/`), never a bare MUI `TextField` / `Select`. A missing control type gets its own `ControlledX`.
- Labels are translated (`t('…')`).
- Layout with `Grid` and `size`.
- Enum options from `useEnumOptions` (to be written on first need), never a hand-written `.map()` over an enum.
- Table rows editing one form: `FormProvider` around the table, `useFormContext` + `useWatch` in the row.
- `setValue(name, value, { shouldValidate: true, shouldDirty: true })` when a change must re-run a dependent rule.
- Domain wrappers (`ClientSelect`…) are generic: `<T extends FieldValues>` with `name: FieldPathByValue<T, Client | null>`.
- Form state lives in react-hook-form only, never in a context or a query cache.
- Available fields: `ControlledTextField`, `ControlledSelect` (options may be `disabled`), `ControlledCheckbox`, `ControlledCheckboxList` (`string[]`; options may carry a `description` and a `disabledReason` shown as a tooltip), `ControlledRadioGroup`, `ControlledToggleButtonGroup` (a few options, one always selected: a document's status), `ControlledDateField` (native date input, `DateOnly | null`, `min` / `max`), `ControlledNumberField` (native number input, `number | null`; bounds through `slotProps.htmlInput`, rules in the schema), `ControlledRichText` (Tiptap, loaded lazily, HTML value, `''` when empty, Quill 1 lists converted on load, tabs and repeated spaces kept).

### Template forms (form engine)

- A form built from a `FormTemplate` is a `TemplateForm` (`src/form-engine/`): it generates the yup schema (`getTemplateSchema`), the defaults (`getDefaultValues`, merged under the stored values; a single choice the old app stored as `false` or a one-element array read as empty or its element; keys without a field kept) and the controls. Never assemble them by hand.
- The template's values are always under `values`; the consumer maps them in and out (a client's values included).
- Format rules on template fields (email, phone) come through `fieldSchemas`, by field id, concatenated to the generated schema (a module constant: `clientFieldSchemas`). Not through `extraSchema`: yup's object `concat` replaces `values` whole instead of merging it. The engine checks the postal code of every address. These format rules (the old app had none) skip a value left as stored (`TemplateForm`'s `values`): a legacy value saves as is, a typed one is checked.
- Fields outside the template (status, document date, client) come through `extraSchema` (memoized), `extraValues` for an edit form, and `renderExtra`, rendered above the template's fields.
- Read-only display (consultation, print): `TemplateView`. Stored HTML is shown through `HtmlContent` only (DOMPurify).
- The engine decides nothing about rights: the consumer chooses between `TemplateForm` and `TemplateView`.

## Example

```ts
// containers/Clients/components/client-schema.ts
export const clientSchema = yup.object({
  firstName: yup.string().trim().required().max(100).default(''),
  lastName: yup.string().trim().required().max(100).default(''),
  birthDate: yup.date().nullable().default(null),
  status: yup.mixed<ClientStatus>().oneOf(CLIENT_STATUSES).required().default('active'),
})

export type ClientSchemaType = yup.InferType<typeof clientSchema>
```

```tsx
// containers/Clients/components/ClientForm.tsx
const ClientForm = ({ client, onSubmit }: ClientFormProps) => {
  const { t } = useTranslation()
  const statusOptions = useEnumOptions('ClientStatus', CLIENT_STATUSES)

  return (
    <FormContainer schema={clientSchema} defaultValues={client && toClientFormValues(client)} onSubmit={onSubmit}>
      {({ control }) => (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <ControlledTextField control={control} name="firstName" label={t('clients.firstName')} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <ControlledSelect control={control} name="status" label={t('clients.status')} options={statusOptions} />
          </Grid>
        </Grid>
      )}
    </FormContainer>
  )
}
```

## Avoid

- A schema defined inside a component, or a factory called on every render without `useMemo`.
- `defaultValues={{ firstName: '', lastName: '' }}` duplicating the schema.
- `required(() => t('…'))`: the message would not follow a language change.
- `<TextField {...register('name')} />`.
- `.strip()` / `.when('$isAdmin')` to hide or disable a field.
- Loading default values with `queueMicrotask`: render the form once the query resolved.

## Source

Adapted from `react-schema-validation` and `react-mui-controls` (continuousai catalog). Deviations: see `doc/plan/step-0.6.md` (journal).
