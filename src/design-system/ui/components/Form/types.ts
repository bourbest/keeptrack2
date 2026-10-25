import { ReactNode } from 'react'
import { FieldValues, UseFormProps, UseFormReturn } from 'react-hook-form'
import type { AnyObjectSchema, InferDraft, InferSubmit } from '@ds/core/yup'
import type { Tone } from '../../button'
import { AnyError, ErrorOverrides } from '../../error'

// A yup object schema describing the whole form — the same schema you'd have
// passed to `yupResolver`. The container builds the resolver and calls
// `.describe()` on it, and — when the concrete schema type is preserved (not
// erased to this constraint) — derives the form's **Draft** and **Submit** types
// from it (see `FormDraftValues` / `FormSubmitValues`).
export type FormSchema = AnyObjectSchema

// The **Submit** type for a form built from schema `S`: the schema's validated
// output (`InferSubmit`), where a `.required()` field is non-null. Falls back to
// the explicit `TFieldValues` for a schema-less form. Delivered to `onSubmit`
// and the `successMessage` callback — the one place the strict shape exists.
export type FormSubmitValues<
  S extends FormSchema | undefined,
  TFieldValues extends FieldValues = FieldValues,
> = S extends FormSchema ? InferSubmit<S> : TFieldValues

// The **Draft** type for a form built from schema `S`: the form-in-progress
// shape, with every non-boolean leaf relaxed to `| null` (its reset state — see
// `@ds/core/yup`'s `InferDraft`). Falls back to the explicit `TFieldValues` for a
// schema-less form. This is what `watch`/`getValues`/`setValue`/`control` and
// `defaultValues` operate on.
//
// The inner `extends FieldValues ? … : FieldValues` guard makes the whole type
// provably assignable to react-hook-form's `FieldValues` constraint *without*
// intersecting `& FieldValues` — an intersection would fold the drafted fields'
// precise types into `Record<string, any>` and turn every `watch('x')` into
// `any`. A concrete drafted object satisfies the guard as-is, so field access
// keeps its honest `T | null` type.
export type FormDraftValues<
  S extends FormSchema | undefined,
  TFieldValues extends FieldValues = FieldValues,
> = S extends FormSchema
  ? InferDraft<S> extends FieldValues
    ? InferDraft<S>
    : FieldValues
  : TFieldValues

// The form methods handed to anything rendered *inside* a `FormContainer` — its
// children render-prop, a dialog's `content`, a stepper step, a form tab, or any
// consumer of `useFormContainerContext`. Identical to react-hook-form's
// `UseFormReturn` except that `watch` is **removed**, deliberately.
//
// That content renders behind `FormContainerContextValue`, which is memoized on
// the lifecycle flags (`isDirty`, `isValid`, `loading`, …) and *not* on the field
// values — so a plain value change never re-renders it. `watch(name)` only
// re-renders the component that called `useForm` (the provider), so a read
// through it silently returns the value from the last render that happened to
// occur. The failure is deceptive rather than obvious: the first edit usually
// flips `isDirty`/`isValid`, the content re-renders once and looks correct, and
// every edit after that is swallowed.
//
// Read a value with `useWatch({ control, name })`, which subscribes the calling
// component directly. To react to changes outside render, use `methods.subscribe`
// in an effect — the callback form of `watch` is a subscription, not a render
// read, and is unaffected by any of this.
export type FormMethods<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TSubmit = TFieldValues,
> = Omit<UseFormReturn<TFieldValues, TContext, TSubmit>, 'watch'>

// The inputs to a single `useForm` that commonly vary per form: the yup schema,
// default values, and validation context (yup `$`-prefixed variables). Produced
// by a `useFormSetup` factory hook and consumed by `FormContainer` (and, through
// it, `MultiFormStep`) to build the form.
//
// There is deliberately no validation `mode` knob: every container form
// validates on **blur** (and re-validates on change once submitted). The submit
// button stays clickable so a submit attempt surfaces and focuses the first
// invalid field, rather than sitting disabled behind an opaque validity gate.
//
// You hand the container the **schema**, not a resolver — it builds the resolver
// from it *and* derives per-field constraints (required / min / max …) for
// inputs to read via `useFieldConstraints`, so a rule is declared once. Omit
// `schema` for an unvalidated form.
//
// `defaultValues` is an **optional partial** of the form: the container always
// seeds from the schema's own `.default()`s (`schema.getDefault()`) and merges
// whatever you pass on top (your value wins; plain objects merge deeply, arrays
// and other leaves replace). So you only spell out the fields you actually seed
// — omit it entirely and the form starts from the schema's declared defaults. It
// keeps react-hook-form's own type, so the async-factory form (`() => Promise<…>`)
// is allowed and merged the same way once it resolves — that's how a form seeds
// itself from server data while showing a loading state via `formState.isLoading`.
// Keyed on the concrete schema type `S` so `FormContainer` can infer it from a
// `useFormSetup={() => ({ schema })}` return and derive Draft/Submit — an
// existing `({ schema })` form becomes fully typed with no call-site generics.
// `TFieldValues` (the Draft) is computed from `S` by default; a schema-less form
// falls back to `FieldValues` (or the caller's explicit type). `defaultValues`
// is thus a partial of the **Draft**, so its nullable leaves seed cleanly.
// `S` defaults to `FormSchema | undefined` (not `undefined`) so a *bare*
// `FormSetup` annotation still accepts any schema — matching the pre-two-type
// behavior. `FormContainer` passes its own inferred `S` explicitly, so this
// default never dilutes the schema-inference path.
export type FormSetup<
  S extends FormSchema | undefined = FormSchema | undefined,
  TContext = unknown,
  TFieldValues extends FieldValues = FormDraftValues<S>,
> = {
  schema?: S
} & Pick<UseFormProps<TFieldValues, TContext>, 'defaultValues' | 'context'>

// A form's **mode** — *what the surface is doing.* The single knob that decides
// the submit gate, the submit label, and the submit's tone, so a call site
// declares *intent* instead of juggling dirty flags and looks. Each mode is one
// row in the `FORM_MODES` registry below; adding a behavior (a destructive
// `delete` submit) is a one-row edit, never new branching.
export interface FormModeConfig {
  // i18n key (global namespace) for the default submit label.
  submitLabelKey: string
  // i18n key (global namespace) for the default success snackbar shown after a
  // clean submit in this mode — a `create` confirms "Created", an `edit` /
  // `autosave` confirms "Changes saved", a `delete` confirms "Deleted". This is
  // what makes the auto success feedback speak to what the form did instead of a
  // single generic message. Overridden per form by `successMessage`. Left
  // `undefined` for a mode that confirms nothing by default (`filters` / `search`
  // — a filter or search panel shouldn't toast on every commit; the results list
  // is the feedback): no snackbar unless the form passes its own `successMessage`.
  successMessageKey?: string
  // The "pristine until dirty" submit gate. When true, the submit enables only
  // once the form is dirty (an `edit` has nothing to save until changed); when
  // false the submit is always clickable. Validity never gates the button — a
  // submit attempt surfaces and focuses the first invalid field.
  requireDirty: boolean
  // Default tone for the submit button (see {@link Tone}). The submit's emphasis
  // is fixed by the surface (always `principal`); only the tone varies by mode.
  tone: Tone
  // A **live** mode commits continuously with no submit affordance: it re-runs
  // `onSubmit` on its trigger, but only once the whole form is valid — an invalid
  // field renders inline and holds the commit back (cross-field chains included).
  // A clean commit fires the mode's success feedback (unless the form opts out
  // with `successMessage`), never locks the fields while committing (it flips
  // `saving`, not `loading`, so you keep typing) and renders no action row (see
  // `FormContainer` — `hideActions`/`pageActions` are forced off). The value is
  // the **trigger**:
  //   - `'blur'`   → commit when a field loses focus (`autosave` — a record that
  //                  saves itself; a blur is a natural "I'm done with this field").
  //   - `'change'` → commit as the values change (`filters` — a panel that applies
  //                  its criteria live). Per-field typing cadence is owned by the
  //                  field itself (`ControlledDebouncedTextField` / `debounceTime`),
  //                  so a discrete input (select, checkbox) applies instantly while
  //                  a search box debounces its own write to form state — there is
  //                  no form-level debounce.
  // Undefined for the ordinary button-driven modes.
  live?: 'blur' | 'change'
  // Arm the unsaved-changes navigation guard while a live form holds an
  // uncommitted edit (a field changed but not yet blurred, or an invalid value
  // that can't commit) — a `beforeunload` prompt plus an in-app route-change
  // discard confirmation. True for `autosave`, where an uncommitted edit is lost
  // work worth warning about; false/undefined for `filters`, whose criteria are
  // ephemeral view state (leaving loses nothing). Only meaningful alongside `live`.
  guardUnsaved?: boolean
  // Every field is optional *by nature* — a query panel where you narrow by
  // whatever you like (`filters` / `search`). Suppresses the per-field `(optional)`
  // qualifier `useFieldLabel` would otherwise append (it'd just be noise when
  // nothing is ever required); `required` itself is untouched, so no `aria-required`
  // appears either way. False for the record-editing modes, where a field's
  // required-ness is real and worth surfacing.
  allFieldsOptional: boolean
}

// The closed registry of form modes. A mode supplies a default tone + label +
// gate; the same `tone` is the cross-surface dictionary shared with buttons and
// dialogs, so a `delete` form submit is byte-identical to a destructive button.
// Every row declares the same keys (with `live: undefined`/`guardUnsaved: false`
// for the button modes and `successMessageKey: undefined` for the confirm-nothing
// mode), so `FORM_MODES[mode].<key>` reads total across the union — the same
// list-it-everywhere convention the button modes use for their gate flags.
export const FORM_MODES = {
  // Always submittable; a submit attempt validates and focuses the first error.
  create: { submitLabelKey: 'create', successMessageKey: 'formSuccess.create', requireDirty: false, tone: 'default', live: undefined, guardUnsaved: false, allFieldsOptional: false },
  // Submittable only when dirty — a pristine edit has nothing to save.
  edit: { submitLabelKey: 'save', successMessageKey: 'formSuccess.edit', requireDirty: true, tone: 'default', live: undefined, guardUnsaved: false, allFieldsOptional: false },
  // A wizard/step form that *advances* rather than saves (same gate as create).
  step: { submitLabelKey: 'next', successMessageKey: 'formSuccess.step', requireDirty: false, tone: 'default', live: undefined, guardUnsaved: false, allFieldsOptional: false },
  // A destructive submit — the tone flows through to the button's look.
  delete: { submitLabelKey: 'delete', successMessageKey: 'formSuccess.delete', requireDirty: false, tone: 'destructive', live: undefined, guardUnsaved: false, allFieldsOptional: false },
  // A live autosave form: saves on blur, no button, and warns before you leave
  // with an uncommitted edit. `submitLabelKey`/`tone` are unused (no submit
  // affordance renders) but kept populated so the button-driven modes' reads stay
  // total — `'save'` already exists in i18n.
  autosave: { submitLabelKey: 'save', successMessageKey: 'formSuccess.autosave', requireDirty: false, tone: 'default', live: 'blur', guardUnsaved: true, allFieldsOptional: false },
  // A live filter panel: applies its criteria as they change, no button. Confirms
  // nothing by default (`successMessageKey: undefined` — a filter shouldn't toast
  // on every tweak), arms no navigation guard (filter state is ephemeral, not
  // unsaved work), and treats every field as optional (`allFieldsOptional`, so no
  // `(optional)` qualifier). Opt into a snackbar per form with `successMessage`.
  filters: { submitLabelKey: 'apply', successMessageKey: undefined, requireDirty: false, tone: 'default', live: 'change', guardUnsaved: false, allFieldsOptional: true },
  // A search form: like `filters`, but button-driven — it applies its criteria on
  // an explicit "Search" submit instead of live as they change. Dirty-gated like
  // `edit` (`requireDirty: true`): the Search button enables once a criterion
  // changes, so an empty search never fires on mount; a clean submit resets the
  // form, re-disabling it until the next change. Confirms nothing by default
  // (`successMessageKey: undefined` — the results are the feedback; opt into a
  // snackbar per form with `successMessage`). Button-driven (`live: undefined`), so
  // it renders the normal action row — submit only, unless the form adds a
  // secondary/cancel — and arms no navigation guard. Its fields are optional by
  // nature too (`allFieldsOptional`).
  search: { submitLabelKey: 'searchSubmit', successMessageKey: undefined, requireDirty: true, tone: 'default', live: undefined, guardUnsaved: false, allFieldsOptional: true },
} as const satisfies Record<string, FormModeConfig>

// The valid mode names — a literal union derived from the registry, so a new
// row is automatically a new accepted value with no separate type to keep in
// sync.
export type FormMode = keyof typeof FORM_MODES

// The debounce (ms) a change-triggered live form (`filters`) applies to a
// free-typing field's write to form state, so a search box fires ~one query per
// pause instead of one per keystroke. A discrete input (select, checkbox, date)
// isn't debounced — it applies instantly. Owned here (not per field) so every
// auto-debounced input agrees; a field that consults `useFormLiveTrigger` reads
// this to decide its own `debounceTime`.
export const FILTER_DEBOUNCE_MS = 400

// Success feedback for a clean form submit, shown through the app's
// `SnackbarProvider`:
//   - omitted     → the mode's default message (`create` → "Created", `edit` /
//                   `autosave` → "Changes saved", `delete` → "Deleted"; see
//                   `FORM_MODES[mode].successMessageKey`). A mode with no default
//                   key (`filters`) stays silent when omitted.
//   - a ReactNode → that message
//   - a callback  → receives the (awaited) `onSubmit` result, the submitted
//                   values, and the `origin` of the submit that fired, so the
//                   message can be built from the saved data — e.g. a translation
//                   with params: `(client) => t('client.saved', { name:
//                   client.name })` — or vary per origin (a "Save" vs a "Save &
//                   approve"): `(c, _v, origin) => t(origin === 'approve' ?
//                   'client.approved' : 'client.saved')`. Return `false` to stay
//                   silent for that particular submit.
//   - `false`     → no snackbar for this form
// `TValues` is the **Submit** type (the validated values handed to a callback);
// it is deliberately unconstrained so a schema-derived Submit shape can be passed
// without asserting it extends `FieldValues`.
export type FormSuccessMessage<TResult = unknown, TValues = FieldValues> =
  | ReactNode
  | false
  | ((result: TResult, values: TValues, origin: SubmitOrigin) => ReactNode | false)

// Resolve a form's `successMessage` to the node to show (or `false` to stay
// silent) after a clean submit. A callback builds the message from the saved
// data; a node shows verbatim; an omitted (`undefined`) message — the prop or a
// callback's return — falls back to `defaultMessage`, the mode's default, which
// is itself `false` for a mode that confirms nothing by default (`filters` /
// `search`) (e.g. `create` → "Created"). `false` stays silent. Shared by `FormContainerProvider`
// and the form-dialog host so both surfaces resolve the default the same way.
export const resolveSuccessMessage = <TResult, TValues>(
  successMessage: FormSuccessMessage<TResult, TValues> | undefined,
  defaultMessage: ReactNode | false,
  result: TResult,
  values: TValues,
  origin: SubmitOrigin,
): ReactNode | false => {
  const message =
    typeof successMessage === 'function' ? successMessage(result, values, origin) : successMessage
  return message === undefined ? defaultMessage : message
}

// Which affordance triggered a submit, handed to the single `onSubmit` so one
// handler can branch — a primary save vs an alternate submit (an "approve", a
// "save & add another"). The built-in primary path — the submit button and
// pressing Enter — submits as `'primary'`; any other string is a caller-defined
// alternate submit that a button drives via `submit('<origin>')`. Kept an open
// string (not a closed union) so a call site names its own origins without a
// registry to edit.
export type SubmitOrigin = string

// Per-call error overrides for a failed submit / action — a partial map by
// `ErrorKind`; unlisted kinds fall through to the app `ErrorProvider` registry.
export type FormContainerOnError = ErrorOverrides

// The standardized form lifecycle, owned by `FormContainerProvider` and shared
// with any descendant — the form body, a standalone action row, or a dialog
// footer rendered outside the `<form>` element — via `useFormContainerContext`.
// This is what lets a parent place its own buttons while the container keeps
// owning loading, error, and async-defaults behavior.
export interface FormContainerContextValue<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TSubmit = TFieldValues,
> {
  // The instance-scoped react-hook-form form, minus `watch` (see `FormMethods`).
  // `TFieldValues` is the **Draft** (what `useWatch`/`getValues`/`setValue`/
  // `control` see); the third generic is the **Submit** type `handleSubmit`'s
  // callback receives. Reading "the current values" anywhere here yields Draft —
  // the Submit shape only surfaces at the `onSubmit` boundary (SPEC Decision 10).
  methods: FormMethods<TFieldValues, TContext, TSubmit>
  // What the form is doing — drives the submit gate, label, and tone (see
  // `FormMode` / `FORM_MODES`).
  mode: FormMode
  // Whether the submit gate is satisfied for this form's `mode`: governed by
  // `FORM_MODES[mode].requireDirty` (dirty for `edit`, always for the rest).
  // Validity is deliberately *not* part of
  // this — the button stays clickable so a submit attempt surfaces and focuses
  // the first invalid field. The submit button / dialog confirm should still
  // also gate on `loading`/`busy`. This is the one gate every submit affordance
  // reads, so an action row, a dialog footer, and a stepper's Next button can
  // never disagree.
  canSubmit: boolean
  // Native `<form>` id. A submit button rendered outside the form element
  // submits it via `<Button type="submit" form={formId}>` — this is how the
  // footer drives submission without living inside the `<form>`.
  formId: string
  // True while a submit or `runAction` is in flight: every field is disabled and
  // the primary button spins.
  loading: boolean
  // True while an **autosave**-mode commit is in flight (see `FormMode`
  // `'autosave'`). Exposed so a caller can show a subtle "Saving…" hint; unlike
  // `loading` it deliberately does **not** disable the fields — an autosave form
  // stays editable while it saves. Always false for the ordinary button-driven modes.
  saving: boolean
  // True while async `defaultValues` resolve — the body shows its loading view.
  defaultsLoading: boolean
  // react-hook-form's dirty flag (any field differs from its default). Feeds the
  // `edit` role's gate and lets a parent observe unsaved changes (e.g. a
  // discard-changes guard). Cleared by the reset after a clean submit.
  isDirty: boolean
  // react-hook-form's raw whole-form validity flag, exposed for consumers that
  // want it directly. Note it only reflects reality once a validation pass has
  // run for the form's `mode`; the submit gate doesn't depend on it — prefer
  // `canSubmit`, which is reliable from mount.
  isValid: boolean
  // The form's `submitCount` (increments on every submit attempt). Drives
  // scroll-to-error retriggering for the error surface and any consumer that
  // needs to react to a fresh submit.
  submitCount: number
  // The last failure — a thrown submit / action, or an async `defaultValues`
  // rejection — or undefined. Cleared on a new attempt and by `dismissError`.
  // Rendered (subject to `onError`) as `errorSurface`.
  error: AnyError
  // The resolved error node to render above the fields (`<ErrorAlert>` or the
  // `onError` override), or null when there's nothing to show.
  errorSurface: ReactNode
  // Clear the current submit-error surface.
  dismissError: () => void
  // Validate, then run `onSubmit` — handed the `origin` of the affordance that
  // fired — through the lifecycle. The primary button and pressing Enter submit
  // as `'primary'`; an alternate submit button passes its own `origin` so the
  // one `onSubmit` can branch on which submit fired. Resolves when the submit
  // settles (validation failed, or `onSubmit` finished / threw), so a parent
  // that drives submission imperatively (a stepper) can await it.
  submit: (origin: SubmitOrigin) => Promise<void>
  // Run an arbitrary async action through the same loading + error machinery
  // (no validation) — backs alternate submits like "Save & add another".
  // Resolves `true` when the action completed without throwing, `false` if it
  // threw (the throw is captured into the error surface, never rethrown).
  runAction: (action: () => unknown) => Promise<boolean>
  // Like `runAction`, but validated against an *alternate* schema rather than
  // the form's own — for a save with looser (or just different) rules, the
  // canonical case being "Save as draft" where most fields aren't required yet.
  // Validates the current values against `schema`; on failure it surfaces each
  // violation as an inline field error like a real submit — letting the fields'
  // `useScrollIntoViewOnError` scroll the topmost one into view (it does not
  // `setFocus`) — then resolves `false` without saving or showing the error
  // surface. On success it hands the parsed values to `action` and runs it
  // through the same loading + error machinery as `runAction`. Unlike `submit`
  // it does not reset the form to pristine — a draft stays dirty.
  runActionWithSchema: <S2 extends FormSchema>(
    schema: S2,
    action: (values: InferSubmit<S2>) => unknown,
  ) => Promise<boolean>
  // True while any descendant has a busy blocker registered via `setBusy`; the
  // action row disables submit while set. Lets an embedded sub-form gate
  // submission without owning the button.
  busy: boolean
  // Register (`true`) / clear (`false`) a named busy blocker, aggregated into `busy`.
  setBusy: (key: string, busy: boolean) => void
  // Register (or clear, with `null`) a slice of validation context under `key`,
  // merged into the form's resolver `context` so the *schema* can validate
  // against async / live data (e.g. server-derived allowed values) read via
  // `this.options.context`. Keyed like `setBusy` — each descendant owns its key;
  // pass `null` to clear. Updating it re-runs the submit gate and re-validates
  // touched fields, so a schema rule fed by fetched data becomes the single
  // source of validity (it gates submit *and* shows inline). Prefer the
  // `useAsyncValidation` hook over calling this directly; `data` must be
  // referentially stable (memoize it), or it re-publishes every render.
  setValidationContext: (key: string, data: unknown) => void
}
