import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { yupResolver } from '@hookform/resolvers/yup'
import { ValidationError } from '@ds/core/yup'
import type { InferSubmit } from '@ds/core/yup'
import { DefaultValues, FieldValues, FormProvider, Path, Resolver, useForm, UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { AnyError, ErrorOutcome } from '../../error'
import { useSnackbar } from '../../snackbar'
import { FieldConstraintsProvider, FieldConstraintsStore } from './fieldConstraints'
import UnsavedChangesGuard from './UnsavedChangesGuard'
import {
  FORM_MODES,
  FormContainerContextValue,
  FormContainerOnError,
  FormMode,
  FormSchema,
  FormSetup,
  FormSuccessMessage,
  resolveSuccessMessage,
  SubmitOrigin,
} from './types'

const FormContainerContext = createContext<FormContainerContextValue | null>(null)

// Minimal shape of the bits of a yup `describe()` we walk. A test's `params`
// can hold a yup `Reference` (e.g. `min(yup.ref('activeFrom'))`); described
// without resolving, a sibling ref keeps `{ __isYupRef, isSibling, path }`.
interface YupRefParam {
  __isYupRef?: boolean
  isSibling?: boolean
  path?: string
}
interface SchemaFieldDescription {
  fields?: Record<string, SchemaFieldDescription>
  tests?: { params?: Record<string, unknown> }[]
}

const isSiblingRef = (value: unknown): value is Required<YupRefParam> => {
  const ref = value as YupRefParam | null
  return !!ref && ref.__isYupRef === true && ref.isSibling === true && typeof ref.path === 'string'
}

// The fields to re-validate when `changed` moves. A ref can target a path *inside*
// a field's value — `yup.ref('merchant.creditLimit')` on a field holding a whole
// record — but react-hook-form reports the change on the field that holds it
// (`merchant`), so a dependent registered under a nested target matches on prefix.
const dependentsOf = (graph: Map<string, Set<string>>, changed: string): string[] => {
  const dependents = [...(graph.get(changed) ?? [])]
  const prefix = `${changed}.`
  for (const [target, targetDependents] of graph) {
    if (target.startsWith(prefix)) dependents.push(...targetDependents)
  }
  return dependents
}

// Walk a schema description and build `referenced field -> fields that reference
// it` (both as dotted RHF paths). This lets the container re-validate a
// *dependent* field when the field it references via a yup `ref` changes — even
// a dependent the user never touched (e.g. one seeded from a default), which a
// touched-only heuristic misses. Sibling refs resolve relative to their parent
// object, so paths are joined at the same nesting level.
const collectRefDependents = (
  description: SchemaFieldDescription,
  parentPath: string,
  out: Map<string, Set<string>>,
): void => {
  const { fields } = description
  if (!fields) return
  for (const [key, fieldDescription] of Object.entries(fields)) {
    const path = parentPath ? `${parentPath}.${key}` : key
    for (const test of fieldDescription.tests ?? []) {
      for (const param of Object.values(test.params ?? {})) {
        if (!isSiblingRef(param)) continue
        const target = parentPath ? `${parentPath}.${param.path}` : param.path
        let dependents = out.get(target)
        if (!dependents) out.set(target, (dependents = new Set()))
        dependents.add(path)
      }
    }
    collectRefDependents(fieldDescription, path, out)
  }
}

// Only a literal `{}`-object is merged into; everything else (arrays, `Date` /
// `DateOnly`, any class instance) is a leaf the override replaces wholesale. A
// prototype check (rather than `instanceof Date` + `Array.isArray`) catches
// every non-plain value in one test.
const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) return false
  const proto = Object.getPrototypeOf(value) as object | null
  return proto === Object.prototype || proto === null
}

// Deep-merge the user-provided partial `defaultValues` (`override`) over the
// schema's own defaults (`base`, from `schema.getDefault()`), so a form only
// spells out the fields it actually seeds and every other field falls back to
// the value the schema declares via `.default()`. The override wins;
// `undefined` on the override side means "not provided" and yields to the base
// (an explicit `null` still overrides, e.g. to clear a field). Plain objects
// merge recursively; arrays and other leaves are replaced whole.
const mergeDefaults = (base: unknown, override: unknown): unknown => {
  if (override === undefined) return base
  if (!isPlainObject(base) || !isPlainObject(override)) return override
  const result: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue
    result[key] = mergeDefaults(base[key], value)
  }
  return result
}

// The schema's `.default()`-derived values, or undefined when there's no schema
// or `getDefault()` throws (e.g. a `lazy` schema needing data we don't have at
// build time) — in which case seeding falls back to the user-provided defaults
// alone.
const schemaDefaults = (schema: FormSchema | undefined): unknown => {
  if (!schema) return undefined
  try {
    return schema.getDefault()
  } catch {
    return undefined
  }
}

// `referenced field path -> set of dependent field paths`, derived from the
// schema. Empty when there's no schema or `describe()` throws (e.g. a `lazy`
// schema needing data we don't have at build time) — the touched-field pass
// still covers the fields the user has reached.
const buildRefDependents = (schema: FormSchema | undefined): Map<string, Set<string>> => {
  const map = new Map<string, Set<string>>()
  if (!schema) return map
  try {
    collectRefDependents(schema.describe() as SchemaFieldDescription, '', map)
  } catch {
    // Leave the map empty; cross-field re-validation degrades to touched fields.
  }
  return map
}

// A stable string key for an autosave form's values, used both to skip a redundant
// emit when a blur produces values identical to the last saved set and to
// detect uncommitted changes for the navigation guard. Best-effort: if the
// values don't serialize (a non-plain leaf), return undefined so the caller
// emits rather than wrongly deduping.
const serializeValues = (values: unknown): string | undefined => {
  try {
    return JSON.stringify(values)
  } catch {
    return undefined
  }
}

// Reach the form lifecycle from any descendant of `FormContainerProvider` — the
// body, a standalone action row, or a dialog footer outside the `<form>`.
export const useFormContainerContext = <
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TSubmit = TFieldValues,
>(): FormContainerContextValue<TFieldValues, TContext, TSubmit> => {
  const ctx = useContext(FormContainerContext)
  if (!ctx) {
    throw new Error('useFormContainerContext must be used within a FormContainerProvider')
  }
  return ctx as unknown as FormContainerContextValue<TFieldValues, TContext, TSubmit>
}

// The live-commit trigger of the nearest form (`'blur'` for `autosave`, `'change'`
// for `filters`), or `undefined` for a button-driven form or no form at all. Unlike
// `useFormContainerContext` this never throws when there's no provider — it mirrors
// the safe-default read of `useFieldConstraints`, so an input can call it
// unconditionally and adapt (a `filters` field auto-debounces its write; see
// `FILTER_DEBOUNCE_MS`) or fall back to writing immediately in every other context.
export const useFormLiveTrigger = (): 'blur' | 'change' | undefined => {
  const ctx = useContext(FormContainerContext)
  return ctx ? FORM_MODES[ctx.mode].live : undefined
}

// Whether the nearest form treats every field as optional by nature — a query
// panel (`filters` / `search`) where nothing is ever required (see
// `FORM_MODES[mode].allFieldsOptional`). Like `useFormLiveTrigger` it never throws
// when there's no provider (returns `false`), so `useFieldLabel` can call it
// unconditionally to decide whether to suppress the `(optional)` qualifier.
export const useFormAllFieldsOptional = (): boolean => {
  const ctx = useContext(FormContainerContext)
  return ctx ? FORM_MODES[ctx.mode].allFieldsOptional : false
}

export interface FormContainerProviderProps<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TSubmitResult = unknown,
  TSubmit = TFieldValues,
> {
  // Factory hook producing this form's setup (resolver / defaultValues / mode /
  // context). Called inside the provider, so derived or async default values are
  // evaluated at mount — the mount-on-open guarantee for dialogs / lazy steps.
  // `TFieldValues` is the **Draft** shape here; the schema type is not tracked at
  // this level (the provider only reads it at runtime), so `FormContainer` — which
  // does infer it — is what derives Draft/Submit and delivers them as generics.
  useFormSetup: () => FormSetup<FormSchema | undefined, TContext, TFieldValues>
  // What the form is doing — decides the submit gate (`canSubmit`), label, and
  // tone via `FORM_MODES`. Required: every form declares its intent rather than
  // inheriting a default that's wrong for half the cases.
  mode: FormMode
  // Awaited submit handler. Handed the `origin` of the affordance that fired
  // (`'primary'` for the primary button / Enter, or an alternate submit's own
  // origin), so one handler can branch on which submit fired. While it runs the
  // provider disables every field and flips `loading`; a throw is captured into
  // `error` (and routed through `onError`). Omit when nothing submits (rare).
  // Its (awaited) return value is handed to a `successMessage` callback.
  //
  // Return `false` (or a promise resolving to it) to **cancel** the submit: the
  // form is left as-is (not reset to pristine) and no success feedback fires,
  // with no error surfaced — for when the handler decides at runtime that
  // nothing was saved, e.g. a confirm dialog opened inside `onSubmit` was
  // dismissed. (Same `false`-cancels contract as a dialog's `onConfirm`.)
  onSubmit?: (
    values: TSubmit,
    methods: UseFormReturn<TFieldValues, TContext, TSubmit>,
    origin: SubmitOrigin,
  ) => TSubmitResult | false
  // Customize / suppress the error surface for a failed submit or `runAction`.
  onError?: FormContainerOnError
  // Success feedback for a clean submit, shown through the app's
  // `SnackbarProvider`. Omit for the mode's default message (`create` →
  // "Created", `edit`/`autosave` → "Changes saved", `delete` → "Deleted"), pass
  // a node to customize, a callback to build the message from the `onSubmit`
  // result, the submitted values, and the submit `origin` (so a "Save" and a
  // "Save & approve" can confirm differently), or `false` to disable for this
  // form.
  successMessage?: FormSuccessMessage<Awaited<TSubmitResult>, TSubmit>
  // Native `<form>` id. Defaults to a generated id. Exposed on the context so a
  // submit button outside the form (a dialog footer) can target it.
  id?: string
  // Disable the whole form: every registered field goes read-only and the submit
  // gate (`canSubmit`) closes, just as it does mid-submit — for a form held
  // inert by an external condition (insufficient permissions, a not-yet-met
  // precondition). Distinct from `loading`, which the container drives itself
  // while a submit runs; the two are OR'd, so a `disabled` form stays disabled
  // through a submit too.
  disabled?: boolean
  // The subtree that reads the lifecycle: the form body, the action row, and —
  // for dialogs — the title and footer, all under one provider.
  children: ReactNode
}

// Owns the standardized form lifecycle (loading, submit error + `onError`
// override, async-defaults loading/rejection) and publishes it via context. It
// renders no chrome itself — `FormBody` renders the `<form>` and `FormContainer`
// / a dialog footer render the buttons. Submission is driven through the
// context (`submit`), never an imperative ref handle.
const FormContainerProvider = <
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TSubmitResult = unknown,
  TSubmit = TFieldValues,
>({
  useFormSetup,
  onSubmit,
  onError,
  successMessage,
  id,
  disabled = false,
  children,
  mode,
}: FormContainerProviderProps<TFieldValues, TContext, TSubmitResult, TSubmit>) => {
  const generatedId = useId()
  const formId = id ?? generatedId
  const snackbar = useSnackbar()
  const { t } = useTranslation('global')

  // The mode's default success message, shown after a clean submit when the form
  // doesn't set its own `successMessage` — so the auto feedback speaks to what
  // the form did (`create` → "Created", `edit` → "Changes saved") instead of one
  // generic line. A mode with no default key (`filters`) resolves to `false` —
  // silent unless the form passes its own `successMessage`. See
  // `FORM_MODES[mode].successMessageKey`.
  const { successMessageKey } = FORM_MODES[mode]
  const defaultSuccessMessage = successMessageKey ? t(successMessageKey) : false

  // Resolve + show the success snackbar for a clean submit: a callback builds the
  // message from the saved data, a node shows verbatim, an omitted
  // `successMessage` falls back to the mode default, and `false` (the prop or a
  // callback's return) stays silent. Shared by the button-mode `submit` and the
  // autosave `emit`.
  const showSuccessFeedback = useCallback(
    (result: Awaited<TSubmitResult>, values: TSubmit, origin: SubmitOrigin) => {
      const message = resolveSuccessMessage(successMessage, defaultSuccessMessage, result, values, origin)
      if (message !== false) snackbar.showSuccess(message)
    },
    [successMessage, defaultSuccessMessage, snackbar],
  )

  // A live form (`autosave` / `filters`, see `FORM_MODES[mode].live`): it commits
  // on its trigger (blur / change) rather than through a submit button. Drives the
  // commit wiring and the `submit` branch below.
  const liveTrigger = FORM_MODES[mode].live
  const isLive = liveTrigger != null
  // Whether this live mode arms the unsaved-changes navigation guard: `autosave`
  // does (an uncommitted edit is lost work), `filters` doesn't (criteria are
  // ephemeral view state). Off entirely for the button-driven modes.
  const guardsUnsaved = FORM_MODES[mode].guardUnsaved === true

  const [loading, setLoading] = useState(false)
  // Live-commit-in-flight, kept separate from `loading` so a live emit does not
  // feed RHF's `disabled` (fields stay editable while a filter/autosave saves).
  const [saving, setSaving] = useState(false)
  // Guarded live modes (`autosave`) only: the form holds edits not yet committed
  // (changed since the last save, or mid-save). Arms the navigation guard so the
  // user can't leave and lose an in-progress edit. Cleared the moment a save
  // settles cleanly. Never set for `filters` (its edits aren't lost work).
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [error, setError] = useState<AnyError>(undefined)

  // Descendant-registered lifecycle contributions, each keyed so independent
  // sub-forms don't clobber each other: busy blockers gate the submit button,
  // and validation-context slices merge into the resolver `context` so the
  // schema can validate against async / live data (see `setValidationContext`).
  const [busyKeys, setBusyKeys] = useState<ReadonlySet<string>>(() => new Set())
  const [contributions, setContributions] = useState<ReadonlyMap<string, unknown>>(() => new Map())

  const setBusy = useCallback((key: string, isBusy: boolean) => {
    setBusyKeys((prev) => {
      if (isBusy === prev.has(key)) return prev
      const next = new Set(prev)
      if (isBusy) next.add(key)
      else next.delete(key)
      return next
    })
  }, [])

  const setValidationContext = useCallback((key: string, data: unknown) => {
    setContributions((prev) => {
      if (data == null) {
        // Clearing an absent key is a no-op — keep identity.
        if (!prev.has(key)) return prev
        const next = new Map(prev)
        next.delete(key)
        return next
      }
      // Skip identical references so a stable `data` doesn't churn re-validation.
      if (prev.get(key) === data) return prev
      const next = new Map(prev)
      next.set(key, data)
      return next
    })
  }, [])

  const busy = busyKeys.size > 0

  const dismissError = useCallback(() => {
    setError(undefined)
  }, [])

  // Record a failure (a thrown submit/action or an async `defaultValues`
  // rejection); `ErrorOutcome` decides how it surfaces.
  const captureError = useCallback((reason: unknown) => {
    setError(reason as AnyError)
  }, [])

  const setup = useFormSetup()

  // The form's initial values: the schema's own `.default()`s, with the
  // user-provided partial `defaultValues` merged on top (the partial wins). This
  // is what lets a call site seed only the fields it cares about and leave the
  // rest to the schema. An async `defaultValues` factory is wrapped so a
  // rejection surfaces through the normal error path (and RHF's loading flag
  // clears) — and its resolved value is merged the same way. react-hook-form
  // reads `defaultValues` once at mount, so this is built once and not re-wrapped
  // on later `setup` identity changes.
  const defaultValues = useMemo(() => {
    const dv = setup.defaultValues
    const base = schemaDefaults(setup.schema)
    const merge = (provided: unknown) => mergeDefaults(base, provided) as DefaultValues<TFieldValues>
    if (typeof dv !== 'function') return merge(dv)
    return (async () => {
      try {
        return merge(await (dv as () => Promise<DefaultValues<TFieldValues>>)())
      } catch (e) {
        captureError(e)
        return merge(undefined)
      }
    }) as typeof dv
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The resolver / useForm context: the static `setup.context` layered with the
  // keyed slices descendants publish via `setValidationContext`. RHF reads this
  // fresh each render, so a new value is picked up on the next validation; the
  // re-validation *trigger* lives in an effect below keyed only on
  // `contributions` (not `setup.context`, whose identity may churn).
  const context = useMemo<TContext | undefined>(
    () =>
      contributions.size === 0
        ? setup.context
        : ({
            ...(setup.context as Record<string, unknown> | undefined),
            ...Object.fromEntries(contributions),
          } as TContext),
    [setup.context, contributions],
  )
  const contextRef = useRef(context)
  contextRef.current = context

  // Build the resolver from the schema (the container owns this now, so a call
  // site can't wire a resolver that disagrees with the schema we introspect for
  // field constraints). A schema-less form is trivially valid.
  //
  // The resolver validates Draft-shaped input and yields Submit-shaped output;
  // RHF types the resolver's input as `TFieldValues` (Draft, what lives in field
  // state), while `yupResolver`'s input type is the schema's `InferSubmit`
  // (Submit). We re-type the input side to Draft — runtime is unchanged (yup
  // casts null-on-required into field errors exactly as before).
  const resolver = useMemo(
    () =>
      setup.schema
        ? (yupResolver(setup.schema) as unknown as Resolver<TFieldValues, TContext, TSubmit>)
        : undefined,
    [setup.schema],
  )

  // `referenced field -> dependent fields` from the schema's yup refs, so a
  // change to a referenced field can re-validate its dependents (see the watch
  // effect). Rebuilt only when the schema changes.
  const refDependents = useMemo(() => buildRefDependents(setup.schema), [setup.schema])
  const refDependentsRef = useRef(refDependents)
  refDependentsRef.current = refDependents

  // Holds the schema-derived per-field constraints; refreshed by `redescribe`
  // and read by inputs through `useFieldConstraints`.
  const fieldConstraints = useMemo(() => new FieldConstraintsStore(), [])

  const methods = useForm<TFieldValues, TContext, TSubmit>({
    resolver,
    defaultValues,
    // Every container form validates on blur (and re-validates on change once
    // submitted). There is no per-form mode knob — the submit button stays
    // clickable so a submit attempt surfaces and focuses the first invalid field.
    mode: 'onBlur',
    context,
    // Disable the whole form while submitting, or when the caller asks for it —
    // RHF propagates this to every registered field. Validated values are
    // captured by `handleSubmit` before this re-render, so `onSubmit` still
    // receives them in full.
    disabled: loading || disabled,
  })

  // The shared runner: flip `loading`, clear any prior error, await the action,
  // capture a throw (routed through onError). Never rethrows — the surface +
  // `error` are the outcome a caller observes; the returned boolean reports
  // whether the action completed without throwing.
  const runAction = useCallback(
    async (action: () => unknown): Promise<boolean> => {
      setLoading(true)
      dismissError()
      try {
        await action()
        return true
      } catch (e) {
        captureError(e)
        return false
      } finally {
        setLoading(false)
      }
    },
    [captureError, dismissError],
  )

  // The live-commit counterpart of `runAction`: same clear-error / await /
  // capture machinery, but it flips `saving` instead of `loading` — so the fields
  // are NOT disabled while a live form (`autosave` / `filters`) commits (you keep
  // typing while it saves). Never rethrows; a throw surfaces through the normal
  // `error` path. Returns whether the action completed cleanly, so `emit` only
  // confirms + clears the unsaved flag on success.
  const runAutosave = useCallback(
    async (action: () => unknown): Promise<boolean> => {
      setSaving(true)
      dismissError()
      try {
        await action()
        return true
      } catch (e) {
        captureError(e)
        return false
      } finally {
        setSaving(false)
      }
    },
    [captureError, dismissError],
  )

  // Like `runAction`, but gated on an *alternate* yup schema instead of skipping
  // validation entirely — for a submit that saves against looser (or just
  // different) rules than the form's own schema, the canonical case being "Save
  // as draft" where most fields aren't required yet. Validates the current values
  // against `schema`; on failure it maps each violation to an inline field error
  // exactly like a real submit, then aborts with `false` and no error surface. On
  // success it hands the parsed values to `action` and runs it through the same
  // loading + error machinery as `runAction`. Unlike `submit`, it does not reset
  // the form to pristine — a draft stays dirty.
  //
  // Scroll-to-error is left to the fields' own `useScrollIntoViewOnError`: setting
  // errors flips each input's `invalid` flag, and the coordinator smoothly scrolls
  // the topmost one into view — the same path a real submit takes. We deliberately
  // don't `setFocus`, which would steal focus and trigger the browser's own
  // focus-scroll, fighting that batched "topmost" behavior. The `clearErrors()`
  // first is what makes a *repeat* draft-save re-scroll: it drives an
  // `invalid` false→true transition even on fields that were already erroring, so
  // they re-register with the coordinator (a repeat real submit relies on
  // `submitCount` bumping for the same effect).
  const runActionWithSchema = useCallback(
    async <S2 extends FormSchema>(
      schema: S2,
      action: (values: InferSubmit<S2>) => unknown,
    ): Promise<boolean> => {
      methods.clearErrors()
      let values: InferSubmit<S2>
      try {
        values = (await schema.validate(methods.getValues(), { abortEarly: false })) as InferSubmit<S2>
      } catch (e) {
        if (e instanceof ValidationError) {
          // `abortEarly: false` collects every violation in `inner`; a lone
          // root-level error can leave `inner` empty, so fall back to `e` itself.
          const violations = e.inner.length > 0 ? e.inner : [e]
          for (const violation of violations) {
            if (violation.path) {
              methods.setError(violation.path as Path<TFieldValues>, {
                type: 'validate',
                message: violation.message,
              })
            }
          }
          return false
        }
        // Not a validation failure (a schema that threw for another reason) —
        // surface it the same way a thrown action would.
        captureError(e)
        return false
      }
      return runAction(() => action(values))
    },
    [methods, runAction, captureError],
  )

  // Live-emit bookkeeping: `emitInFlightRef` serializes commits (only one at a
  // time), `emitPendingRef` remembers that a change arrived mid-commit so the
  // latest values are emitted on completion (latest-wins), and `savedKeyRef`
  // holds the last *saved* values' key — used to skip a redundant save and to
  // tell whether the current values are uncommitted (the guard). Seeded from the
  // initial (server-provided) defaults by an effect below, so reverting to them
  // reads as "saved".
  const emitInFlightRef = useRef(false)
  const emitPendingRef = useRef(false)
  const savedKeyRef = useRef<string | undefined>(undefined)

  // The autosave commit, fired on blur (a field lost focus) or an explicit
  // flush (Enter): validate the whole form (which populates inline errors and
  // resolves cross-field chains, without stealing focus the way `handleSubmit`
  // would), and save only when valid. Unlike `submit` it never resets the form,
  // and it runs through `runAutosave` so the fields stay editable. On a clean save
  // it clears the unsaved flag and pops the success snackbar (subject to
  // `successMessage`). An invalid form saves nothing — the last results stand.
  // Serialized so overlapping changes can't race: a change during a commit
  // re-runs the emit with the latest values once the commit settles.
  const emit = useCallback(
    async (origin: SubmitOrigin): Promise<void> => {
      // Held inert, or async defaults still resolving → nothing to emit yet.
      if (disabled || methods.formState.isLoading) return
      // A commit is running: mark that another is due and let it re-run on finish.
      if (emitInFlightRef.current) {
        emitPendingRef.current = true
        return
      }
      const valid = await methods.trigger()
      if (!valid) return
      // `onSubmit` is gated by the `trigger()` above, so these are known-valid
      // values — the same Submit contract as the button path. A type-level cast,
      // not a second validation pass. (A schema-less live form has TSubmit =
      // TFieldValues, so this is an identity.) Serialization/keying below still
      // operate on the same runtime object.
      const values = methods.getValues() as unknown as TSubmit
      const key = serializeValues(values)
      // Nothing changed since the last save (e.g. a blur that edited nothing) —
      // don't re-save or re-notify.
      if (key !== undefined && key === savedKeyRef.current) return

      emitInFlightRef.current = true
      emitPendingRef.current = false
      // Capture the (awaited) onSubmit result so a `successMessage` callback can
      // build its message from the saved data, mirroring the button-mode submit.
      // A handler that returns `false` cancels the save (same contract as the
      // button submit): nothing is committed, so the unsaved flag stands.
      let result: Awaited<TSubmitResult> | false | undefined
      const ok = await runAutosave(async () => {
        result = await Promise.resolve(onSubmit?.(values, methods, origin))
      })
      emitInFlightRef.current = false

      if (ok && result !== false) {
        savedKeyRef.current = key
        setHasUnsavedChanges(false)
        // Success feedback, gated on a wired `onSubmit` (nothing was saved
        // otherwise). An omitted `successMessage` shows the mode default;
        // `successMessage === false`, or a callback returning `false`, opts out —
        // the escape hatch for a filter panel that doesn't want a snackbar on
        // every commit.
        if (onSubmit) showSuccessFeedback(result!, values, origin)
      }

      // A change landed while we were committing — emit the latest now.
      if (emitPendingRef.current) {
        emitPendingRef.current = false
        void emit(origin)
      }
    },
    [disabled, methods, runAutosave, onSubmit, showSuccessFeedback],
  )

  // Validate, then run `onSubmit` (handed the `origin` of the affordance that
  // fired) through the lifecycle, and on a clean submit re-seed the form to the
  // submitted values — dropping the dirty state so the form is pristine again
  // (what re-disables the dirty-gated submit button after a save) — and show
  // success feedback. `handleSubmit` is built per call so this submit's `origin`
  // is captured; on an invalid form it surfaces and focuses the first error and
  // nothing runs.
  const submit = useCallback(
    (origin: SubmitOrigin): Promise<void> => {
      // A live form has no submit button, but Enter still fires the native form
      // submit — route it through the live emit (which validates, commits, and
      // confirms) so it behaves like an immediate flush of pending changes.
      if (isLive) return emit(origin)
      return methods.handleSubmit(async (values) => {
        // Capture the (awaited) onSubmit result so a `successMessage` callback
        // can build its message from the saved data. A handler that returns
        // `false` cancels the submit (see below).
        let result: Awaited<TSubmitResult> | false | undefined
        const ok = await runAction(async () => {
          // Promise.resolve: TSubmitResult is unconstrained (sync or async).
          result = await Promise.resolve(onSubmit?.(values, methods, origin))
        })
        // Three outcomes: the handler threw (`ok` is false → the error surfaced,
        // form untouched); it returned `false` to *cancel* (e.g. a confirm
        // dialog inside onSubmit was dismissed — no save happened, so leave the
        // form dirty and stay silent, no error); or it settled cleanly — only
        // then re-seed the form to pristine and show success feedback.
        if (ok && result !== false) {
          // `values` is the resolver's Submit output; reset re-seeds field state
          // (Draft) to it, so cast back at the type level (runtime is the same
          // object graph the fields already hold).
          methods.reset(values as unknown as TFieldValues)
          // Auto success feedback. Gated on `onSubmit` being wired — when a
          // parent drives submission itself (no handler here), nothing was
          // actually saved by this form. An omitted `successMessage` shows the
          // mode default; `successMessage === false` opts out, so does a callback
          // returning `false`.
          if (onSubmit) showSuccessFeedback(result!, values, origin)
        }
      })()
    },
    [isLive, emit, methods, runAction, onSubmit, showSuccessFeedback],
  )

  // The error surface for a failed submit / action (see `ErrorOutcome`).
  const errorSurface = useMemo<ReactNode>(
    () => (error ? <ErrorOutcome error={error} overrides={onError} onDismiss={dismissError} /> : null),
    [error, onError, dismissError],
  )

  // Reading these subscribes the provider so it re-renders (and refreshes the
  // context) when defaults finish loading, a submit is attempted, or the form
  // crosses the pristine/dirty or valid/invalid boundary.
  const { isLoading: defaultsLoading, submitCount, isDirty, isValid } = methods.formState

  // Holds the latest setup for the callbacks below (so they read the current
  // schema without re-creating on every setup identity change).
  const setupRef = useRef(setup)
  setupRef.current = setup

  // (Re-)resolve the schema against the current values + context and push the
  // description to the constraints store. Run on every relevant trigger (mount,
  // value change, context change), so a `.when()`-
  // conditional `required`/`min` tracks the values it depends on. A `lazy` schema
  // (or a describe that needs data we don't have yet) can throw — fall back to no
  // derived constraints rather than breaking the render.
  const redescribe = useCallback(() => {
    const { schema } = setupRef.current
    if (!schema) {
      fieldConstraints.setDescription(undefined)
      return
    }
    try {
      fieldConstraints.setDescription(
        schema.describe({
          value: methods.getValues(),
          context: contextRef.current,
        }),
      )
    } catch {
      fieldConstraints.setDescription(undefined)
    }
  }, [methods, fieldConstraints])

  // Refresh constraints on mount, when async defaults finish resolving, and on
  // every value change (covers the post-submit reset too).
  useEffect(() => {
    redescribe()
  }, [redescribe, defaultsLoading])
  useEffect(() => {
    const subscription = methods.watch((_values, { name }) => {
      redescribe()
      // Cross-field rules (e.g. a yup `ref` like `expiresOn >= activeFrom`): RHF
      // only re-validates the field that changed, so a *dependent* field that
      // was already valid won't flip to an error on its own when the field it
      // references changes — the form goes invalid (the gate catches it) but the
      // dependent input shows no error. Re-validate the fields that reference the
      // changed one (from the schema's ref graph), plus the already-touched
      // fields (to cover non-ref dependencies like `.when()` / custom tests).
      // Mode is `onBlur`, so on-change re-validation only kicks in once the form
      // has been submitted.
      if (!methods.formState.isSubmitted) return

      const touched = methods.formState.touchedFields
      const candidates = new Set<string>(Object.keys(touched))
      if (name) for (const dependent of dependentsOf(refDependentsRef.current, name)) candidates.add(dependent)
      candidates.delete(name ?? '')

      // Only re-validate a candidate that the user has touched *or* that already
      // holds a value: a ref-dependent seeded from a default (untouched but
      // populated) should surface its conflict, while an untouched empty field
      // must not flash a premature "required". `min`/`max`/ref tests skip absent
      // values, so a populated field can only gain a real cross-field error.
      const toValidate = [...candidates].filter((field) => {
        if (field in touched) return true
        const value = methods.getValues(field as Path<TFieldValues>)
        return value != null && value !== ''
      })
      if (toValidate.length > 0) {
        void methods.trigger(toValidate as Path<TFieldValues>[])
      }
    })
    return () => subscription.unsubscribe()
  }, [methods, redescribe])

  // A descendant changed validation context (e.g. async data resolved): refresh
  // the field constraints (a `.when($ctx)` rule may flip), and re-surface errors
  // on already-touched fields so a newly-rejected value lights up — without
  // flashing errors on fields the user hasn't reached yet.
  useEffect(() => {
    redescribe()
    const touched = Object.keys(methods.formState.touchedFields)
    if (touched.length > 0) {
      void methods.trigger(touched as Parameters<typeof methods.trigger>[0])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contributions])

  // Guarded live modes (`autosave`): track whether the current values are
  // uncommitted, so the navigation guard can arm. The save itself is driven on
  // blur (by `FormBody`) and on Enter — not from here. A dedicated watch
  // (separate from the constraints/cross-field one above) flips the flag on every
  // change by comparing against the last saved key; `emit` clears it on a clean
  // save. Inert for `filters` and the button-driven modes (no guard to feed).
  useEffect(() => {
    if (!guardsUnsaved) return
    const subscription = methods.watch(() => {
      const key = serializeValues(methods.getValues())
      setHasUnsavedChanges(key === undefined || key !== savedKeyRef.current)
    })
    return () => subscription.unsubscribe()
  }, [guardsUnsaved, methods])

  // Live modes: seed the saved-values baseline from the initial (usually
  // server-provided) defaults once they've resolved, so the form starts as
  // "saved" and reverting an edit back to those values reads as saved — which is
  // what lets `emit` skip a redundant commit (and, for `autosave`, disarms the
  // guard). Runs once — `emit` owns the key from the first commit on.
  useEffect(() => {
    if (!isLive || defaultsLoading) return
    if (savedKeyRef.current === undefined) savedKeyRef.current = serializeValues(methods.getValues())
  }, [isLive, defaultsLoading, methods])

  // Change-triggered live modes (`filters`): commit as the values change,
  // coalesced to the next microtask so a burst of synchronous edits — a "clear
  // all" that resets several fields at once — applies once instead of per field.
  // There is deliberately **no** form-level time-debounce: a discrete input
  // (select, checkbox, date) writes to form state immediately and so applies
  // instantly, while a free-text field owns its own cadence through
  // `ControlledDebouncedTextField`/`debounceTime` (its value reaches form state,
  // and so reaches this watch, only after the field's debounce). `emit` validates
  // + dedups, so an unchanged or invalid change commits nothing. Inert for the
  // blur-triggered and button-driven modes.
  useEffect(() => {
    if (liveTrigger !== 'change') return
    let scheduled = false
    const subscription = methods.watch(() => {
      if (scheduled) return
      scheduled = true
      queueMicrotask(() => {
        scheduled = false
        void emit(mode)
      })
    })
    return () => subscription.unsubscribe()
  }, [liveTrigger, mode, methods, emit])

  // The single submit gate every affordance reads, driven by the mode's
  // `requireDirty`: `edit`/`search` require a change first (nothing to save/search
  // until a field moves); `create`/`step`/`delete` are always submittable (a
  // submit attempt validates and focuses the first invalid field). Validity never
  // gates the button. A `disabled` form can never submit, whatever its values.
  const canSubmit = !disabled && (FORM_MODES[mode].requireDirty ? isDirty : true)

  const value = useMemo<FormContainerContextValue<TFieldValues, TContext, TSubmit>>(
    () => ({
      methods,
      mode,
      canSubmit,
      formId,
      loading,
      saving,
      defaultsLoading,
      submitCount,
      isDirty,
      isValid,
      error,
      errorSurface,
      dismissError,
      submit,
      runAction,
      runActionWithSchema,
      busy,
      setBusy,
      setValidationContext,
    }),
    [
      methods,
      mode,
      canSubmit,
      formId,
      loading,
      saving,
      defaultsLoading,
      submitCount,
      isDirty,
      isValid,
      error,
      errorSurface,
      dismissError,
      submit,
      runAction,
      runActionWithSchema,
      busy,
      setBusy,
      setValidationContext,
    ],
  )

  return (
    <FormProvider {...methods}>
      <FormContainerContext.Provider value={value as unknown as FormContainerContextValue}>
        <FieldConstraintsProvider value={fieldConstraints}>{children}</FieldConstraintsProvider>
        {guardsUnsaved && <UnsavedChangesGuard active={hasUnsavedChanges} />}
      </FormContainerContext.Provider>
    </FormProvider>
  )
}

export default FormContainerProvider
