import { DialogProps } from '@mui/material'
import type { LucideIcon } from 'lucide-react'
import { ReactNode, RefObject } from 'react'
import { DefaultValues, FieldValues } from 'react-hook-form'
import type { Tone } from '../button'
import { type FormMethods, FormMode, FormSchema, FormSuccessMessage } from '../components/Form/types'
import { AnyError, ErrorOverrides } from '../error'
import { ErrorContextValue } from '../error/ErrorProvider'

// ---------------------------------------------------------------------------
// Dialog mode — the per-surface "purpose" registry
// ---------------------------------------------------------------------------

/** A dialog mode's defaults: the confirm tone and a default confirm label. */
export interface DialogModeConfig {
  // Default confirm tone (see {@link Tone}); overridable per call via `confirmTone`.
  tone: Tone
  // i18n key (global namespace) for the default confirm label.
  confirmLabelKey: string
}

// What a (plain / confirm) dialog is *doing*. A dialog declares its purpose and
// the tone + default confirm label follow — the dialog never picks a look.
// `confirmation` / `info` are dialog-only (they don't superpose onto other
// surfaces) precisely because they're modes, not tones.
export const DIALOG_MODES = {
  confirmation: { tone: 'default', confirmLabelKey: 'dialog.confirm' },
  destructive: { tone: 'destructive', confirmLabelKey: 'dialog.delete' },
  info: { tone: 'default', confirmLabelKey: 'dialog.ok' },
} as const satisfies Record<string, DialogModeConfig>

export type DialogModeName = keyof typeof DIALOG_MODES

// ---------------------------------------------------------------------------
// Public API types
// ---------------------------------------------------------------------------

/**
 * What `open` accepts: the props directly, or a thunk that resolves to them
 * ("open-then-load"). When `TOpenProps` is `void`, `open()` takes no argument.
 */
export type OpenInput<TOpenProps> = TOpenProps | (() => Promise<TOpenProps>)

/**
 * What a confirm / submit handler returns. The host derives busy state, error
 * display, and whether to close entirely from this single value:
 *  - a value           → close immediately; `open()` resolves with it
 *  - a Promise         → `submitting` until it settles (resolve → close, throw
 *                        → stay open + error, resolve `false` → stay open)
 *  - `false`           → stay open, no error
 */
export type SubmitOutcome<TResult> = TResult | false | Promise<TResult | false>

/** The body: a node, or a render callback that receives the content context. */
export type DialogContent<TCtx> = ReactNode | ((ctx: TCtx) => ReactNode)

/** A header slot (`title` / `subtitle`): a node, or a render callback. */
export type DialogHeaderSlot<TCtx> = ReactNode | ((ctx: TCtx) => ReactNode)

/** Context passed to `content`, `title`, action slots, `onConfirm`, `onError`. */
/** Members shared by both dialog content contexts. */
export interface DialogContentContextBase<TOpenProps, TResult> {
  /** The (snapshotted) value passed to `open()`. */
  props: TOpenProps
  /** Close + resolve `open()` with an optional result. */
  close: (result?: TResult) => void
  /** The raw error thrown by the last lifecycle action, or undefined. */
  error: AnyError
  /** Run an arbitrary action through the dialog's own busy/error/close machinery. */
  run: (action: () => SubmitOutcome<TResult>) => void
}

/**
 * Context for `useDialog` / `useConfirmDialog`, whose primary action is Confirm.
 * `useFormDialog` uses `FormDialogContentContext`, which names the same two
 * members `submit` / `submitting` to match a form's vocabulary.
 */
export interface DialogContentContext<TOpenProps, TResult, TState = void>
  extends DialogContentContextBase<TOpenProps, TResult> {
  /** True while the confirm action (or a `run`) is in flight. */
  confirming: boolean
  /** Trigger Confirm imperatively. Same as pressing the button. No-op while confirming. */
  confirm: () => void
  /**
   * Whatever `useDialogState` returned for this instance — the one piece of state
   * every slot sees, so a toolbar control and the body it filters stay in step.
   * `undefined` for a dialog that declares no `useDialogState`, and during the
   * loading phase of an open-then-load (no slot that can read it runs yet).
   */
  state: TState
}

/** Confirm handler context = content context, used at confirm time. */
export type DialogConfirmContext<TOpenProps, TResult, TState = void> = DialogContentContext<
  TOpenProps,
  TResult,
  TState
>

/** Options shared by every dialog kind. `TResult` is carried by `TCtx`. */
export interface BaseDialogOptions<TCtx> {
  /** Header title. A render fn receives the content context. */
  title: DialogHeaderSlot<TCtx>
  /** Supporting line under the title. A render fn receives the content context. */
  subtitle?: DialogHeaderSlot<TCtx>
  /**
   * Lucide icon shown as a tinted tile at the header's left — pass the component
   * (`UserPlus`), not an element. The tile follows the dialog's tone, so a
   * destructive dialog gets a destructive tile.
   */
  icon?: LucideIcon

  /**
   * Confirm button label. Default depends on the hook: role-based for
   * useFormDialog (`global:create` when opened as `create`, `global:save` as
   * `edit`), `global:dialog.ok` (useDialog), `global:dialog.confirm`
   * (useConfirmDialog, or `dialog.delete` when destructive).
   */
  confirmLabel?: string
  /** Lucide icon before the confirm label — pass the component (`Send`), not an element. */
  confirmIcon?: LucideIcon
  /**
   * Cancel button label. Default: `global:dialog.close` (useDialog) or
   * `global:dialog.cancel` (useFormDialog / useConfirmDialog).
   */
  cancelLabel?: string
  /**
   * The dialog's purpose, from which the confirm button's tone and default label
   * follow (see `DIALOG_MODES`). Default: `'confirmation'`. The confirm button's
   * emphasis is always `principal`; cancel is always `normal`.
   */
  mode?: DialogModeName
  /**
   * Override the confirm button's tone independently of `mode` (e.g. a
   * `confirmation` dialog whose confirm should read `'success'`). Defaults to the
   * mode's tone. The cancel button is always the default tone.
   */
  confirmTone?: Tone

  /** Hide the confirm button entirely. Default: false. */
  hideConfirm?: boolean
  /** Hide the cancel button. Default: false. */
  hideCancel?: boolean

  /**
   * Put the confirm button in its busy state on top of the dialog's own — for
   * work the dialog doesn't own (a mutation fired from the body, a dependency
   * still loading). Additive: the dialog stays busy while its own confirm /
   * submit is in flight regardless of what this returns.
   */
  confirmLoading?: boolean | ((ctx: TCtx) => boolean)
  /**
   * Disable the confirm button on top of the dialog's own gate — a precondition
   * the dialog can't see (nothing picked in the body, a sub-resource still
   * loading). Additive: it can only ever disable, never enable a Confirm the
   * dialog has already gated (an invalid form stays gated).
   */
  confirmDisabled?: boolean | ((ctx: TCtx) => boolean)

  /**
   * Tooltip on the confirm button. A render fn receives the content context, so
   * the text can explain a disabled state (e.g. why the form is invalid). The
   * button is wrapped so the tooltip shows even while Confirm is disabled.
   * Omit / return a falsy value for no tooltip.
   */
  confirmTooltip?: ReactNode | ((ctx: TCtx) => ReactNode)

  /** Actions anchored to the far left of the footer (detached). */
  additionalActions?: ReactNode | ((ctx: TCtx) => ReactNode)
  /** Buttons in the right cluster, immediately left of Confirm (alternate submits). */
  confirmAdjacentActions?: (ctx: TCtx) => ReactNode

  // --- Layout passthrough to MUI <Dialog> ---
  maxWidth?: DialogProps['maxWidth']
  fullWidth?: boolean

  /** Disallow implicit dismissal (backdrop click + Escape). Default: false. */
  disableDismiss?: boolean

  /** Body shown while the dialog is in its loading phase. Default: a skeleton. */
  loadingContent?: ReactNode | (() => ReactNode)

  /**
   * Per-call error overrides for a lifecycle error (a throw from `onConfirm` /
   * `onSubmit`, or an open-then-load rejection) — a partial map by `ErrorKind`;
   * unlisted kinds fall through to the app `ErrorProvider` registry. The dialog
   * stays open on error.
   */
  onError?: ErrorOverrides
}

export interface DialogOptions<TOpenProps = void, TResult = void, TState = void>
  extends BaseDialogOptions<DialogContentContext<TOpenProps, TResult, TState>> {
  /** The body. Either static content or a render callback. */
  content: DialogContent<DialogContentContext<TOpenProps, TResult, TState>>
  /**
   * The dialog's own state, as a **hook** — it runs inside the open dialog, once
   * per instance, with the open-time props. Whatever it returns is `ctx.state` in
   * every slot (`title`, `toolbar`, `content`, `additionalActions`, `onConfirm`),
   * and because it lives in the dialog rather than at the call site, changing it
   * re-renders all of them together. That is what lets a search field in the
   * `toolbar` filter the `content`.
   *
   * A `useState` at the declaration site cannot do this: the dialog reads its
   * options from a ref and does not re-render when the declaring component does.
   *
   * Call your own hooks freely — `useState`, a form, a query, a domain hook:
   *
   * ```ts
   * useDialogState: (props) => useEditPayments(props.loanId)
   * useDialogState: () => { const [query, setQuery] = useState(''); return { query, setQuery } }
   * ```
   *
   * Rules of Hooks apply, so the reference must be stable across renders (declare
   * it outside the component, or in a `useCallback`-free module scope). TypeScript
   * has no partial generic inference, so a dialog that also names `TOpenProps` has
   * to spell all three: `useDialog<Props, Result, State>`.
   */
  useDialogState?: (props: TOpenProps) => TState
  /**
   * Give the body the dialog's edges: no content padding, and the body itself is
   * the dialog's only scroll region — so the dialog's height is capped instead of
   * following its content, and a list of fifty multi-line rows still fits a laptop
   * screen. What fills it is yours (rows, or anything else); content that wants
   * padding carries its own. The header and the action band are unchanged — pair
   * it with `hideConfirm` for a read-only list that only closes. Default: false.
   */
  edgeToEdge?: boolean
  /**
   * A band between the header and the body — a search field, a filter row, a
   * count. It keeps its height and never scrolls, so what it holds stays put
   * however far the body has been scrolled. A render fn receives the content
   * context. The band carries the surface gutter itself, so hand it the controls
   * rather than a padded wrapper.
   */
  toolbar?: ReactNode | ((ctx: DialogContentContext<TOpenProps, TResult, TState>) => ReactNode)
  /** Runs when confirm is pressed. Its return drives the submit model. */
  onConfirm?: (ctx: DialogConfirmContext<TOpenProps, TResult, TState>) => SubmitOutcome<TResult>
}

export interface DialogHandle<TOpenProps, TResult> {
  /**
   * Open the dialog. Returns a promise that resolves once it has fully closed
   * (after the exit animation): the confirmed result, or `null` on cancel /
   * dismiss. When `TOpenProps` is `void`, call `open()` with no args.
   */
  open: [TOpenProps] extends [void]
    ? (props?: OpenInput<TOpenProps>) => Promise<TResult | null>
    : (props: OpenInput<TOpenProps>) => Promise<TResult | null>
  /** Imperatively request close (animates out, resolves `open()` with null). */
  close: () => void
  /** Whether an instance is currently mounted (open or animating out). */
  isOpen: boolean
}

// --- useFormDialog ---------------------------------------------------------

/**
 * A display value chosen per form **mode** (`create` / `edit` / …). A form
 * dialog opens as `create` or `edit` (see `FormDialogHandle`); the matching entry
 * is used — resolved the instant the opener runs, *before* `defaultValues` or an
 * open-thunk load, so a per-mode `title` shows immediately with no skeleton
 * flash. Use it for the two strings that differ between the flows: `title` and
 * `confirmLabel` (the latter takes no render context, so a map is the only way to
 * vary it — "Create" vs "Save"). A `Partial` over the open modes: spell out only
 * the modes this dialog actually opens as; an absent mode falls back to the
 * surface default.
 */
export type PerFormMode<T> = Partial<Record<FormMode, T>>

export interface FormDialogContentContext<
  TFieldValues extends FieldValues,
  TOpenProps,
  TResult,
> extends DialogContentContextBase<TOpenProps, TResult> {
  /**
   * The instance-scoped form, minus `watch` (see `FormMethods`). Drill
   * `form.control` into `Controlled*` fields, and read a value the content
   * renders from with `useWatch({ control: form.control, name })` — this content
   * sits behind the container's memoized context, so `watch` would go stale.
   */
  form: FormMethods<TFieldValues>
  /** True while submit (or a `run`) is in flight. Reflects RHF `isSubmitting` too. */
  submitting: boolean
  /** Trigger submit imperatively (validate → `onSubmit`). No-op while submitting. */
  submit: () => void
}

export type FormDialogConfirmContext<
  TFieldValues extends FieldValues,
  TOpenProps,
  TResult,
> = FormDialogContentContext<TFieldValues, TOpenProps, TResult>

export interface FormDialogOptions<
  TFieldValues extends FieldValues,
  TOpenProps = void,
  TResult = TFieldValues,
> extends Omit<
    BaseDialogOptions<FormDialogContentContext<TFieldValues, TOpenProps, TResult>>,
    'title' | 'subtitle' | 'confirmLabel' | 'mode'
  > {
  /**
   * Header title. A render fn receives the content context, or pass a per-mode
   * `{ create, edit }` map to vary it by opener. Each map entry is itself a node
   * *or* a render fn — so a static side resolves instantly at open (no skeleton),
   * while a callback side (e.g. `(ctx) => t('editTitle', { name: ctx.props.name })`)
   * waits for props like any title callback:
   * `{ create: t('createTitle'), edit: (ctx) => t('editTitle', { name: ctx.props.name }) }`.
   */
  title:
    | DialogHeaderSlot<FormDialogContentContext<TFieldValues, TOpenProps, TResult>>
    | PerFormMode<DialogHeaderSlot<FormDialogContentContext<TFieldValues, TOpenProps, TResult>>>

  /** Supporting line under the title. Takes the same shapes as `title`. */
  subtitle?:
    | DialogHeaderSlot<FormDialogContentContext<TFieldValues, TOpenProps, TResult>>
    | PerFormMode<DialogHeaderSlot<FormDialogContentContext<TFieldValues, TOpenProps, TResult>>>

  /**
   * Confirm button label. Defaults from the opener's mode — `global:create` for
   * `create()`, `global:save` for `edit()`. Pass a plain string to override
   * both, or a per-mode `{ create, edit }` map to set each explicitly — the map
   * is the only way to differ the label per mode, as it takes no render context.
   */
  confirmLabel?: string | PerFormMode<string>

  /**
   * Form defaults: a static object, or a factory receiving the open-time props.
   * The factory may be async (return a Promise) — the dialog shows the shared
   * loading phase while it resolves.
   *
   * Optional. When omitted, the form seeds entirely from the `schema`'s own
   * `.default()`s; when both are given, this partial is merged on top (it wins).
   * Provide at least one of `defaultValues` / `schema` so the form has a shape.
   */
  defaultValues?:
    | DefaultValues<TFieldValues>
    | ((
        props: TOpenProps,
      ) => DefaultValues<TFieldValues> | Promise<DefaultValues<TFieldValues>>)

  /** Optional yup schema; the dialog builds the resolver and field constraints from it. */
  schema?: FormSchema

  /**
   * Success feedback for a completed submit, shown through the app's
   * `SnackbarProvider` once the dialog closes (not shown when `onSubmit`
   * returns `false` and the dialog stays open). Gated on a real `onSubmit`: a
   * collect-and-return dialog (no handler — see `onSubmit`) saved nothing, so it
   * stays silent unless you set this explicitly. Omit for the global default
   * message (`global:success`), pass a node to customize, a callback to build
   * the message from the submit result — e.g. a translation with params from
   * the saved data — or `false` to disable for this dialog.
   */
  successMessage?: FormSuccessMessage<TResult, TFieldValues>

  /** The body. Always a render callback; the form is passed via `ctx.form`. */
  content: (ctx: FormDialogContentContext<TFieldValues, TOpenProps, TResult>) => ReactNode

  /**
   * Runs on a valid submit. Same `SubmitOutcome` contract as `onConfirm`.
   * Optional: when omitted it defaults to `(data) => data` — close and resolve
   * the opener (`create` / `edit`) with the form values (the sync
   * "collect-and-return" case). This is why `TResult` defaults to `TFieldValues`;
   * provide `onSubmit` to resolve with anything else (e.g. a mutation result).
   */
  onSubmit?: (
    data: TFieldValues,
    ctx: FormDialogConfirmContext<TFieldValues, TOpenProps, TResult>,
  ) => SubmitOutcome<TResult>
}

/**
 * What `useFormDialog` returns. Unlike a plain dialog's single `open`, a form
 * dialog has no generic opener: you open it as `create` or `edit`, and that
 * choice *is* the `FormMode` declaration — the dialog never derives intent from
 * its props. The submit gate follows from which one you call (see `FormMode`).
 */
export interface FormDialogHandle<TOpenProps, TResult> {
  /**
   * Open as a **create** form — Confirm enables on **valid** values (pristine
   * valid defaults can submit, so a collect-and-return dialog confirms
   * immediately). A shortcut for opening with no record: `props` defaults to
   * `null`. Pass `props` if a create flow still needs context (e.g. a parent id).
   * Resolves once the dialog has fully closed: the result, or `null` on cancel /
   * dismiss.
   */
  create: (props?: OpenInput<TOpenProps>) => Promise<TResult | null>
  /**
   * Open as an **edit** form — Confirm enables on **dirty *and* valid** (a
   * pristine edit has nothing to save). Pass the record being edited (or a thunk
   * that loads it). Resolves once the dialog has fully closed: the result, or
   * `null` on cancel / dismiss. When `TOpenProps` is `void`, call `edit()` with
   * no args.
   */
  edit: [TOpenProps] extends [void]
    ? (props?: OpenInput<TOpenProps>) => Promise<TResult | null>
    : (props: OpenInput<TOpenProps>) => Promise<TResult | null>
  /** Imperatively request close (animates out, resolves the opener with null). */
  close: () => void
  /** Whether an instance is currently mounted (open or animating out). */
  isOpen: boolean
}

// --- useConfirmDialog ------------------------------------------------------

export interface ConfirmDialogOptions<TOpenProps = void>
  extends BaseDialogOptions<DialogContentContext<TOpenProps, boolean>> {
  /** The body. Shorthand for a text-only confirm. */
  message?: DialogContent<DialogContentContext<TOpenProps, boolean>>
  /**
   * The dialog's purpose (see `mode` on `BaseDialogOptions`). `'destructive'`
   * makes the confirm button destructive and defaults its label to delete.
   * Default: `'confirmation'`.
   */
  // (inherited `mode` documents the full set; called out here for discoverability)
  /** Optional async work to run on confirm. Throw → stays open + ErrorAlert. */
  onConfirm?: (
    ctx: DialogConfirmContext<TOpenProps, boolean>,
  ) => void | false | Promise<void | false>
}

// --- useSearchDialog -------------------------------------------------------

/**
 * One selectable row in a search dialog. A consumer's richer item type extends
 * this (e.g. adding a `to` route); `open()` resolves the chosen item as that
 * full type, so the extra fields survive the round-trip.
 */
export interface SearchDialogItem {
  /** Stable id — React key and identity. */
  id: string
  /** Primary display text; the main thing the query matches against. */
  label: string
  /** Optional category header the row is grouped under. */
  group?: string
  /** Extra match text (descriptions, synonyms) — searched, not shown. */
  keywords?: string[]
  /** Optional leading icon component, e.g. `LayoutGrid` (not an element). */
  icon?: LucideIcon
}

export interface SearchDialogOptions<T extends SearchDialogItem = SearchDialogItem> {
  /**
   * The rows to search across, snapshotted when the dialog opens. Filtered on
   * `label` + `group` + `keywords` as the user types, and grouped by `group`.
   */
  items: T[]
  /** Search field placeholder. Default: `global:search.placeholder`. */
  placeholder?: string
  /** Dialog max width. Default: `'sm'`. */
  maxWidth?: DialogProps['maxWidth']
}

/**
 * What `useSearchDialog` returns. A search dialog has a single `open()` (no
 * role, no props): it shows the palette and resolves once it has fully closed —
 * the chosen item, or `null` on cancel / dismiss.
 */
export interface SearchDialogHandle<T> {
  /** Open the palette. Resolves the picked item, or `null` on dismiss. */
  open: () => Promise<T | null>
  /** Imperatively request close (animates out, resolves the opener with null). */
  close: () => void
  /** Whether an instance is currently mounted (open or animating out). */
  isOpen: boolean
}

// --- useSelectDialog -------------------------------------------------------

/**
 * A backend query result for a select dialog — structurally the shape of
 * TanStack Query's `useQuery` return (like `DataGridPageQueryResult`), so the
 * direct return of `useQuery` is assignable and `@ds/ui` keeps no react-query
 * dependency. Extra members are ignored.
 */
export interface SelectDialogQueryResult<T> {
  /** The current list of options. `undefined` until the first load resolves. */
  data: T[] | undefined
  /**
   * True during the first fetch, while there is no data to show yet — this is
   * `useQuery`'s `isLoading`. Background refetches (data already present) do not
   * raise it, so a disabled query with no data reports `false`, not a stuck
   * loading state.
   */
  isLoading: boolean
  /** True when the last fetch failed — renders the load-error state. `useQuery`'s `isError`. */
  isError?: boolean
}

/** The default filter shape when no `schema` is given: a single search string. */
export interface DefaultSelectFilters {
  /** Bound to the built-in search field; `null` when empty. */
  search: string | null
}

/** Context passed to a select dialog's `onConfirm` (and `filters`). */
export interface SelectDialogContentContext<TFilters extends FieldValues> {
  /**
   * The filter form, minus `watch` (see `FormMethods`). Drill `form.control`
   * into `Controlled*` inputs and read values with `useWatch`.
   */
  form: FormMethods<TFilters>
  /** True while the confirm action (or an `onConfirm`) is in flight. */
  confirming: boolean
  /** The raw error thrown by the last `onConfirm`, or undefined. */
  error: AnyError
}

/**
 * Options shared by both select-dialog kinds. `TFilters` defaults to a single
 * `search` field; pass a `schema` + `filters` render fn for multiple filter
 * inputs (a mini `DataGridPage` filter form, without the URL state).
 */
export interface SelectDialogOptionsBase<T, TFilters extends FieldValues = DefaultSelectFilters> {
  /** Header title. */
  title: ReactNode

  /**
   * The backend data source. A **hook** (it calls `useQuery` or equivalent): the
   * name starts with `use` so `react-hooks` lint recognizes the call, and the
   * dialog invokes it unconditionally on every render. Receives the current
   * filter values (debounced at the input level — see `filters`). The hook
   * reference must be stable across renders (Rules of Hooks).
   */
  useData: (filters: TFilters) => SelectDialogQueryResult<T>

  /**
   * Stable row id — React key, selection identity, and dedup across filter
   * changes. Optional for add-only pickers (no `preselected`): when omitted,
   * selection is tracked by object reference, which is stable within a fetched
   * page. Provide it whenever you open with a `preselected` value or need a
   * selection to survive filter changes / refetches.
   */
  getOptionId?: (item: T) => string
  /** Primary display text for a row. */
  getOptionLabel: (item: T) => string
  /** Optional secondary (sub) text for a row. */
  getOptionSecondary?: (item: T) => ReactNode
  /** Optional leading icon component (e.g. `Building2`), not an element. */
  getOptionIcon?: (item: T) => LucideIcon | undefined

  // --- filters ---
  /**
   * yup schema for the filter form. Omit for the built-in single-search default
   * (`{ search }`). Provide it (with `filters`) for multiple filter inputs; the
   * form seeds from `schema.getDefault()`.
   */
  schema?: FormSchema
  /**
   * Render the filter inputs, bound to the internal form via `ctx.form.control`.
   * Default: one `ControlledSearchField` on `search`. Use debounced inputs
   * (`ControlledSearchField` / `ControlledDebouncedTextField`) for text so the
   * query doesn't refetch on every keystroke.
   */
  filters?: (ctx: SelectDialogContentContext<TFilters>) => ReactNode
  /** Placeholder for the built-in search field. Default: `global:selectDialog.searchPlaceholder`. */
  searchPlaceholder?: string
  /**
   * Delay in ms before the built-in search field's value reaches the filter form
   * — the cadence `useData` refetches at. `0` refetches per keystroke. Default:
   * 400. Ignored when you render your own `filters`; debounce those inputs there.
   */
  debounceTime?: number

  // --- footer / layout ---
  /** Confirm button label. Default: `global:selectDialog.confirm`. */
  confirmLabel?: string
  /** Cancel button label. Default: `global:dialog.cancel`. */
  cancelLabel?: string
  maxWidth?: DialogProps['maxWidth']
  fullWidth?: boolean
  /** Disallow implicit dismissal (backdrop click + Escape). Default: false. */
  disableDismiss?: boolean
  /** Per-call error overrides for a throw from `onConfirm` (a partial map by `ErrorKind`). */
  onError?: ErrorOverrides
}

/** Single-select options. `open()` / `onConfirm` deal in one `T`. */
export interface SelectDialogOptionsSingle<T, TFilters extends FieldValues = DefaultSelectFilters>
  extends SelectDialogOptionsBase<T, TFilters> {
  multiple?: false
  /**
   * Optional work run when Confirm is pressed, before the dialog resolves.
   * Return `false` to veto (stay open, no error); throw to show the error and
   * stay open; otherwise the dialog closes and `open()` resolves the item.
   */
  onConfirm?: (
    selection: T,
    ctx: SelectDialogContentContext<TFilters>,
  ) => void | false | Promise<void | false>
}

/** Multi-select options. `open()` / `onConfirm` deal in a `T[]`. */
export interface SelectDialogOptionsMultiple<T, TFilters extends FieldValues = DefaultSelectFilters>
  extends SelectDialogOptionsBase<T, TFilters> {
  multiple: true
  /** As {@link SelectDialogOptionsSingle.onConfirm}, but for the chosen array. */
  onConfirm?: (
    selection: T[],
    ctx: SelectDialogContentContext<TFilters>,
  ) => void | false | Promise<void | false>
}

export type SelectDialogOptions<T, TFilters extends FieldValues = DefaultSelectFilters> =
  | SelectDialogOptionsSingle<T, TFilters>
  | SelectDialogOptionsMultiple<T, TFilters>

/**
 * What `useSelectDialog` returns. `open()` shows the picker and resolves once it
 * has fully closed — the chosen selection (`T` single / `T[]` multi), or `null`
 * on cancel / dismiss. Pass an optional `preselected` value to open with rows
 * already chosen (edit an existing selection).
 */
export interface SelectDialogHandle<R> {
  /** Open the picker, optionally with a pre-selected value. Resolves the selection, or `null`. */
  open: (preselected?: R) => Promise<R | null>
  /** Imperatively request close (animates out, resolves the opener with null). */
  close: () => void
  /** Whether an instance is currently mounted (open or animating out). */
  isOpen: boolean
}

// ---------------------------------------------------------------------------
// Internal types (provider / host plumbing)
// ---------------------------------------------------------------------------

/** Loading-aware body phase. open/close transitions are the MUI `open` prop. */
export type DialogPhase = 'loading' | 'open' | 'loadError'

export type DialogVariant = 'plain' | 'form' | 'search' | 'select'

/**
 * The host-uniform (generics-erased) select config the host stores and hands to
 * `DialogSelectBody`. Items are erased to `unknown` and filters to `FieldValues`
 * (the host treats every select dialog the same); the hook casts on the way in
 * and the body re-narrows nothing — it only reads through the accessors.
 */
export interface SelectDialogInternalConfig {
  title: ReactNode
  useData: (filters: FieldValues) => SelectDialogQueryResult<unknown>
  getOptionId?: (item: unknown) => string
  getOptionLabel: (item: unknown) => string
  getOptionSecondary?: (item: unknown) => ReactNode
  getOptionIcon?: (item: unknown) => LucideIcon | undefined
  multiple: boolean
  schema?: FormSchema
  filters?: (ctx: SelectDialogContentContext<FieldValues>) => ReactNode
  searchPlaceholder: string
  debounceTime: number
  confirmLabel: string
  cancelLabel: string
  onConfirm?: (
    selection: unknown,
    ctx: SelectDialogContentContext<FieldValues>,
  ) => void | false | Promise<void | false>
}

/**
 * The normalized options the host reads from a ref: the public options plus
 * `variant` and a `form` config (the form's `TFieldValues` erased to
 * `FieldValues`, since the host treats every form uniformly). The default
 * `<unknown, unknown>` is the erased form the non-generic provider/host store.
 */
export interface InternalDialogOptions<
  TOpenProps = unknown,
  TResult = unknown,
  TState = unknown,
> extends Omit<
    BaseDialogOptions<DialogContentContext<TOpenProps, TResult, TState>>,
    'title' | 'subtitle' | 'confirmLabel'
  > {
  variant: DialogVariant
  // title / subtitle / confirmLabel widened to the per-mode map (form dialogs
  // only; plain dialogs never set a map). The host resolves the map by
  // `instance.mode`.
  title:
    | DialogHeaderSlot<DialogContentContext<TOpenProps, TResult, TState>>
    | PerFormMode<DialogHeaderSlot<DialogContentContext<TOpenProps, TResult, TState>>>
  subtitle?:
    | DialogHeaderSlot<DialogContentContext<TOpenProps, TResult, TState>>
    | PerFormMode<DialogHeaderSlot<DialogContentContext<TOpenProps, TResult, TState>>>
  confirmLabel?: string | PerFormMode<string>
  // plain
  content?: DialogContent<DialogContentContext<TOpenProps, TResult, TState>>
  edgeToEdge?: boolean
  toolbar?: ReactNode | ((ctx: DialogContentContext<TOpenProps, TResult, TState>) => ReactNode)
  useDialogState?: (props: TOpenProps) => TState
  onConfirm?: (ctx: DialogContentContext<TOpenProps, TResult, TState>) => SubmitOutcome<TResult>
  // form — TFieldValues is erased to FieldValues (host-uniform)
  form?: {
    defaultValues?:
      | DefaultValues<FieldValues>
      | ((
          props: TOpenProps,
        ) => DefaultValues<FieldValues> | Promise<DefaultValues<FieldValues>>)
    schema?: FormSchema
    successMessage?: FormSuccessMessage
    content: (ctx: FormDialogContentContext<FieldValues, TOpenProps, TResult>) => ReactNode
    onSubmit: (
      data: FieldValues,
      ctx: FormDialogContentContext<FieldValues, TOpenProps, TResult>,
    ) => SubmitOutcome<TResult>
  }
  // search — items erased to the public `SearchDialogItem` shape (host-uniform);
  // selecting a row closes the dialog, resolving the opener with that item.
  search?: {
    items: SearchDialogItem[]
    placeholder?: string
  }
  // select — items erased to `unknown`, filters to `FieldValues` (host-uniform).
  // A search field (or custom filter form) over a backend-driven, selectable
  // list; a confirm footer resolves the opener with the chosen item(s).
  select?: SelectDialogInternalConfig
}

/** A registered dialog: a stable handle to the consumer's latest options. */
export interface DialogDescriptor {
  optionsRef: RefObject<InternalDialogOptions>
  /**
   * The `ErrorContext` captured at the opener's call site (which sits under the
   * app `ErrorProvider`, unlike the host, which `DialogProvider` renders outside
   * it). The host re-provides this via `ErrorContextBridge` so a blocking error
   * raised inside the dialog (e.g. a 409 on submit) reaches `present()` and opens
   * its dialog on top, instead of degrading to an inline alert. `null` when there
   * is no provider.
   */
  errorContextRef: RefObject<ErrorContextValue | null>
}

/** One open instance, pushed onto the provider stack. */
export interface DialogInstance {
  instanceId: string
  descriptor: DialogDescriptor
  openInput: OpenInput<unknown>
  /**
   * The form `FormMode` chosen by the opener that ran (`create` / `edit`). Read
   * by the host's form branch instead of deriving intent from props. Undefined
   * for plain / confirm dialogs (no form mode).
   */
  mode?: FormMode
  /** Resolves the opener's deferred (guarded against double-settle). */
  resolve: (result: unknown) => void
  /** Set by the host on mount: animate out + settle. Used by `handle.close()`. */
  requestClose?: () => void
}

export interface DialogContextValue {
  push: (
    descriptor: DialogDescriptor,
    openInput: OpenInput<unknown>,
    resolve: (result: unknown) => void,
    mode?: FormMode,
  ) => DialogInstance
  remove: (instanceId: string) => void
}
