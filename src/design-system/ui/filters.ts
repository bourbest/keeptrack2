import { definePreference } from '@ds/core/storage'
import * as yup from '@ds/core/yup'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { NavigationType, useLocation, useNavigationType, useSearchParams } from 'react-router-dom'

/* =================== PREFERENCE-ENABLED STORE =================== */
/**
 * The enable/disable flag for the saved-filters feature, one per
 * `preferencesEnabledKey`. Backed by `@ds/core/storage`, which supplies the
 * cross-key sharing (every component on the same key stays in sync without
 * prop-drilling or a provider), the cross-tab `storage` listener, and — because it
 * is `'user'`-scoped — automatic clearing on logout.
 *
 * `enabled` is the default when nothing is stored: preferences are opt-out, not opt-in.
 */
const enabledPreference = (key: string) =>
  definePreference<boolean>({ key: `filters:enabled:${key}` })

const getEnabled = (key: string): boolean => enabledPreference(key).get() ?? true

const subscribePreference = (key: string, cb: () => void) => enabledPreference(key).subscribe(cb)

const setEnabledInStore = (key: string, enabled: boolean) => {
  enabledPreference(key).set(enabled)
}

/**
 * A page's saved filter set. Serialized as the flat `Record<string, string>` the URL
 * uses, so what is stored is exactly what gets replayed into the search params.
 * `'user'`-scoped: these are the signed-in person's filters and go on logout.
 */
const savedFiltersPreference = (key: string) =>
  definePreference<Record<string, string>>({
    key: `filters:saved:${key}`,
    // Only string entries survive a read: anything else means the stored shape has
    // drifted, and a half-parsed filter set is worse than none.
    parse: (raw) => {
      const parsed = JSON.parse(raw) as unknown
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined
      const out: Record<string, string> = {}
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof v === 'string' && v !== '') out[k] = v
      }
      return Object.keys(out).length === 0 ? undefined : out
    },
  })

const NOOP_SUBSCRIBE = () => () => {}

/**
 * Read and toggle the same enable/disable preference flag that `useUrlFilters` uses.
 *
 * Pass the key you also pass to `useUrlFilters` as `preferencesEnabledKey`. Any component
 * (sibling, parent, separate page) that calls this with the same key stays in sync — flipping
 * the toggle here re-renders every other consumer instantly, on the same tab and across tabs.
 *
 * When `key` is `undefined`, this returns `[true, noop]`.
 *
 * @example
 * ```tsx
 * const [enabled, setEnabled] = usePreferenceEnabled('orders-filters-enabled')
 * <Switch checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
 * ```
 */
export const usePreferenceEnabled = (
  key: string | undefined,
): readonly [boolean, (enabled: boolean) => void] => {
  const subscribe = useCallback(
    (cb: () => void) => (key ? subscribePreference(key, cb) : NOOP_SUBSCRIBE()),
    [key],
  )
  const getSnapshot = useCallback(() => (key ? getEnabled(key) : true), [key])
  const enabled = useSyncExternalStore(subscribe, getSnapshot, () => true)
  const setEnabled = useCallback(
    (next: boolean) => {
      if (key) setEnabledInStore(key, next)
    },
    [key],
  )
  return [enabled, setEnabled] as const
}

export interface UseUrlFiltersOptions {
  /**
   * Optional localStorage key. When provided, filters are persisted as a user preference and
   * restored on mount whenever the URL has no filter values for the schema.
   */
  storageKey?: string
  /**
   * Optional localStorage key for an enable/disable toggle on the preferences feature itself.
   * When provided, the boolean stored at this key gates whether the saved preference is
   * auto-loaded on mount / navigation. Disabling the toggle also resets the URL filters back
   * to default — the saved data in `storageKey` is preserved. Defaults to enabled when
   * missing or invalid.
   *
   * Has no effect unless `storageKey` is also provided.
   */
  preferencesEnabledKey?: string
  /**
   * If true (default), URL updates use `replace` so filter changes don't pollute browser history.
   */
  replace?: boolean
  /**
   * Schema field names that should be synced with the URL but **not** persisted to the saved
   * preference. Typical use case: a free-text search input (`'contains'`, `'search'`) that
   * belongs in a shareable URL but shouldn't be re-applied from yesterday's session.
   *
   * Effects when a key is listed here:
   * - It is stripped from what we write to `localStorage`.
   * - It is reset to default when restoring a saved preference into the URL on mount.
   * - It is ignored by `preferences.matches` so typing into the field doesn't make it flip.
   * - `preferences.restore()` clears it back to default along with the rest of the schema.
   * - `hasFilters` still considers it (it's an active filter, just a non-persisted one).
   *
   * For stable hook identity, define this list at module scope or wrap it in `useMemo`.
   */
  excludeFromPreferences?: readonly string[]
  /**
   * A partial filter set seeded into the URL on mount/navigation when the URL
   * carries no schema fields and no saved preference is applied. These are
   * ACTIVE filters, not defaults: the schema defaults are still the empty
   * state, so a seeded field reads as an active filter (chip, badge, tab
   * highlight) and clearing it returns to the empty state — never back to the
   * preset. Must be referentially stable.
   *
   * Precedence on an empty URL: a saved preference (when enabled) wins, then
   * `initialFilters`, then the schema defaults (empty). An explicit URL (any
   * schema field present) wins over both. See the `DataGridPage` spec's
   * "Initial filter preset" for the full semantics.
   */
  initialFilters?: Record<string, unknown>
  /**
   * Lets a sibling hook (e.g. `useUrlSort` via `useUrlListParams`) fold its own
   * URL params into the saved preference. The params named in `keys` are
   * preserved through `save` / `restore` / toggle / auto-restore even though
   * they are not schema fields; `entries` are the current non-default
   * serialized values, folded into `save()` and `matches`. Internal — set by
   * `useUrlListParams`; consumers never pass this.
   */
  extraPersist?: FiltersExtraPersist
}

/**
 * Sibling-owned URL params (sort) merged into the filter preference. See
 * `extraPersist` on {@link UseUrlFiltersOptions}.
 */
export interface FiltersExtraPersist {
  /** Param keys this extra owns (e.g. sort + dir). Reconciled alongside schema fields. */
  keys: readonly string[]
  /** Current non-default extra entries, serialized — folded into `save()` and `matches`. */
  entries: Record<string, string>
  /** True when the live URL carries an explicit value for this extra (so auto-restore lets the URL win on it). */
  urlHasValue: boolean
}

export interface FiltersPreferences {
  /** Whether saving filters as a preference is currently enabled. */
  enabled: boolean
  /** Toggle the preferences feature; persisted to `preferencesEnabledKey` when configured. */
  setEnabled: (enabled: boolean) => void
  /**
   * Load the saved preference back into the URL. No-op when nothing is saved.
   *
   * `extendUpdate` is an advanced escape hatch for composing the URL update with sibling URL
   * state (e.g. pagination params owned by a separate hook). It receives the in-flight
   * `URLSearchParams` *after* the saved preference has been applied; mutate it in place.
   * This keeps the entire URL change inside a single `setSearchParams` call, avoiding the
   * stale-closure problem you hit if you chain multiple `setSearchParams` calls.
   */
  restore: (extendUpdate?: (params: URLSearchParams) => void) => void
  /**
   * Write the current filters to the saved preference. This is the **only** way to persist —
   * `setFilters` and `reset` never write to `localStorage` on their own. Also flips `enabled`
   * to `true` if it wasn't already, so the saved preference auto-loads on the next visit /
   * navigation. No-op when `storageKey` is not configured.
   */
  save: () => void
  /**
   * `true` when the current filters equal the saved preference. When no preference is saved,
   * the saved state is treated as "all defaults" — so `matches` is `true` only if the current
   * filters are also all defaults, and `false` as soon as the user changes anything. This
   * makes a "Save preference" affordance driven by `!matches` light up the moment filters
   * drift from the persisted state, including on a fresh page with nothing saved yet.
   */
  matches: boolean
}

export type FiltersUpdater<T> = Partial<T> | ((prev: T) => Partial<T>)

/**
 * Advanced escape hatch passed to `setFilters` / `reset` / `preferences.restore` to compose
 * the URL update with sibling URL state (e.g. pagination owned by a separate hook). It runs
 * inside the same `setSearchParams` updater, after the hook's own changes are applied. Mutate
 * the params in place. This avoids the stale-closure problem of chaining multiple
 * `setSearchParams` calls.
 */
export type FiltersExtendUpdate = (params: URLSearchParams) => void

const isArraySchema = (s: unknown): s is yup.ArraySchema<unknown[], yup.AnyObject> =>
  (s as { type?: string })?.type === 'array'

const isBooleanSchema = (s: unknown): boolean => (s as { type?: string })?.type === 'boolean'

const parseBool = (v: string | null): boolean | undefined => {
  if (v === 'true' || v === '1') return true
  if (v === 'false' || v === '0') return false
  return undefined
}

const readRawFromParams = (
  fields: Record<string, unknown>,
  params: URLSearchParams,
): Record<string, unknown> => {
  const raw: Record<string, unknown> = {}
  for (const key of Object.keys(fields)) {
    const field = fields[key]
    if (isArraySchema(field)) {
      const all = params.getAll(key)
      if (all.length === 0) continue
      const values = all.length === 1 && all[0]?.includes(',') ? all[0].split(',') : all
      raw[key] = values.filter((v) => v !== '')
    } else if (isBooleanSchema(field)) {
      const parsed = parseBool(params.get(key))
      if (parsed !== undefined) raw[key] = parsed
    } else {
      const v = params.get(key)
      if (v !== null && v !== '') raw[key] = v
    }
  }
  return raw
}

const isEmpty = (v: unknown): boolean =>
  v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)

/**
 * Whether two filter values are equal for the purpose of "is this field at its
 * default?". Treats all empty-ish values (`null` / `undefined` / `''` / `[]`)
 * as equal, compares arrays element-wise and Dates by time. Exported so the
 * `DataGridPage` chip row / badge measure active filters the exact same way the
 * URL strip-defaults logic does.
 */
export const valuesEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) return true
  if (isEmpty(a) && isEmpty(b)) return true
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    return a.every((x, i) => x === b[i])
  }
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()
  return false
}

/**
 * Serialize a single filter value to its string form (or `null` when empty).
 * Exported for the `DataGridPage` chip row's best-effort default chip content.
 */
export const serializeValue = (v: unknown): string | null => {
  if (isEmpty(v)) return null
  if (Array.isArray(v)) return v.map((x) => String(x)).join(',')
  if (v instanceof Date) return v.toISOString()
  return String(v)
}

const serializeFilters = (
  fields: Record<string, unknown>,
  filters: Record<string, unknown>,
  defaults: Record<string, unknown>,
  exclude?: ReadonlySet<string>,
): Record<string, string> => {
  const out: Record<string, string> = {}
  for (const key of Object.keys(fields)) {
    if (exclude?.has(key)) continue
    if (valuesEqual(filters[key], defaults[key])) continue
    const serialized = serializeValue(filters[key])
    if (serialized !== null) out[key] = serialized
  }
  return out
}

const writeToParams = (
  fields: Record<string, unknown>,
  current: URLSearchParams,
  filters: Record<string, unknown>,
  defaults: Record<string, unknown>,
): URLSearchParams => {
  const next = new URLSearchParams(current)
  for (const key of Object.keys(fields)) {
    const isDefault = valuesEqual(filters[key], defaults[key])
    const serialized = isDefault ? null : serializeValue(filters[key])
    if (serialized === null) next.delete(key)
    else next.set(key, serialized)
  }
  return next
}

const recordsEqual = (a: Record<string, string>, b: Record<string, string>): boolean => {
  const aKeys = Object.keys(a)
  if (aKeys.length !== Object.keys(b).length) return false
  return aKeys.every((k) => a[k] === b[k])
}

/**
 * A saved filter set is only as good as the schema it was saved against. Rename a
 * field, drop a value from an enum, change a type, and the stored entries still *look*
 * fine — they are strings in `localStorage` — but replaying them silently steers a
 * query with a field the server no longer knows, or a status that no longer exists.
 * The cast the hook does on read is `assert: false`, so nothing catches it either.
 *
 * So the saved set is pruned against the live schema before it is trusted, entry by
 * entry: what still validates is kept, what doesn't is dropped. Per entry rather than
 * all-or-nothing, so one retired status doesn't cost the user their other five filters.
 *
 * Validation runs the value through the **same path the URL takes** — the same param
 * parsing, the same cast, then a real `validateSync` — so "valid" can't drift from
 * "what this hook will actually do with it". Defaults fill the fields the saved set
 * omits, so a required field merely being absent is not read as a failure.
 */
const pruneSavedFilters = <T extends yup.AnyObject>(
  saved: Record<string, string>,
  schema: yup.ObjectSchema<T>,
  fields: Record<string, unknown>,
  extraKeys: ReadonlySet<string>,
): { kept: Record<string, string> | null; dropped: string[] } => {
  const kept: Record<string, string> = {}
  const dropped: string[] = []
  const candidates: Record<string, string> = {}

  for (const [key, value] of Object.entries(saved)) {
    // Sibling-owned params (sort, …) are not in this schema — their owner validates them.
    if (extraKeys.has(key)) kept[key] = value
    else if (key in fields) candidates[key] = value
    else dropped.push(key) // the field was renamed or removed outright
  }

  const invalid = new Set<string>()
  try {
    const raw = readRawFromParams(fields, new URLSearchParams(candidates))
    schema.validateSync(schema.cast(raw, { stripUnknown: true, assert: false }), {
      abortEarly: false,
      stripUnknown: true,
    })
  } catch (error) {
    for (const issue of (error as yup.ValidationError).inner ?? []) {
      // `tags[0]` / `range.from` report against a nested path; the saved entry is the root.
      const root = issue.path?.split(/[.[]/)[0]
      if (root) invalid.add(root)
    }
  }

  for (const [key, value] of Object.entries(candidates)) {
    if (invalid.has(key)) dropped.push(key)
    else kept[key] = value
  }

  return { kept: Object.keys(kept).length > 0 ? kept : null, dropped }
}

const readSavedPreference = <T extends yup.AnyObject>(
  storageKey: string | undefined,
  schema: yup.ObjectSchema<T>,
  fields: Record<string, unknown>,
  extraKeys: ReadonlySet<string>,
): Record<string, string> | null => {
  if (!storageKey) return null
  const stored = savedFiltersPreference(storageKey).get()
  return stored ? pruneSavedFilters(stored, schema, fields, extraKeys).kept : null
}

/**
 * Manage a set of filters synchronized with URL search params and (optionally) persisted in
 * localStorage as a user preference.
 *
 * Behavior:
 * - The URL is the source of truth for the current filter values.
 * - On mount, if preferences are enabled, a saved preference exists, and the URL has none of
 *   the schema's fields, the saved preference is loaded into the URL.
 * - If the URL already has any of the schema's fields on mount, the URL wins and the saved
 *   preference is left untouched (so it can still be restored later via `preferences.restore`).
 * - The saved preference is only ever updated by explicit user actions (`setFilters`, `reset`),
 *   never by external URL changes — so navigating to a shared link won't overwrite the user's
 *   stored filters.
 *
 * @example
 * ```tsx
 * const filterSchema = yup.object({
 *   search: yup.string().default(''),
 *   status: yup.string().oneOf(['active', 'inactive']),
 *   tags: yup.array(yup.string().required()).default([]),
 *   page: yup.number().default(0),
 * })
 *
 * const [filters, setFilters, reset, preferences] = useUrlFilters(filterSchema, {
 *   storageKey: 'orders-filters',
 *   preferencesEnabledKey: 'orders-filters-enabled',
 * })
 *
 * setFilters({ search: 'foo' })           // shallow-merge update
 * setFilters((prev) => ({ page: prev.page + 1 }))
 * setFilters({ status: null })            // clears the field from the URL
 * reset()                                 // clears all schema-managed params
 * preferences.setEnabled(false)           // pause "remember my filters"
 * if (!preferences.matches) preferences.restore()   // go back to saved filters
 * ```
 */
export const useUrlFilters = <T extends yup.AnyObject>(schema: yup.ObjectSchema<T>, options: UseUrlFiltersOptions = {}) => {
  const {
    storageKey,
    preferencesEnabledKey,
    replace = true,
    excludeFromPreferences,
    initialFilters,
    extraPersist,
  } = options
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const navigationType = useNavigationType()

  const fields = schema.fields as Record<string, unknown>

  const defaults = useMemo<Record<string, unknown>>(
    () => (schema.getDefault() ?? {}) as Record<string, unknown>,
    [schema],
  )

  const excludeSet = useMemo(() => new Set(excludeFromPreferences ?? []), [excludeFromPreferences])

  const extraKeySet = useMemo(() => new Set(extraPersist?.keys ?? []), [extraPersist?.keys])
  const extraEntries = extraPersist?.entries
  const extraUrlHasValue = extraPersist?.urlHasValue ?? false

  const filters = useMemo(() => {
    const raw = readRawFromParams(fields, searchParams)
    return schema.cast(raw, { stripUnknown: true, assert: false }) as T
  }, [searchParams, schema, fields])

  // Strip schema-field params whose values equal their defaults. `setFilters` already does
  // this on writes, but URLs from external navigation (shared links, bookmarks, manual edits)
  // can carry default-valued params — those add no information and would otherwise block the
  // saved-preference restore, which treats any schema field's presence as "URL wins".
  useEffect(() => {
    const stale: string[] = []
    for (const key of Object.keys(fields)) {
      if (!searchParams.has(key)) continue
      if (valuesEqual((filters as Record<string, unknown>)[key], defaults[key])) {
        stale.push(key)
      }
    }
    if (stale.length === 0) return
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const key of stale) next.delete(key)
        return next
      },
      { replace: true },
    )
  }, [searchParams, fields, filters, defaults, setSearchParams])

  const [preferencesEnabled, setPreferencesEnabled] = usePreferenceEnabled(preferencesEnabledKey)

  const enabledRef = useRef(preferencesEnabled)
  useEffect(() => {
    enabledRef.current = preferencesEnabled
  }, [preferencesEnabled])

  const [savedPreference, setSavedPreference] = useState<Record<string, string> | null>(() =>
    readSavedPreference(storageKey, schema, fields, extraKeySet),
  )

  // Write the pruned set back, so a schema change heals storage instead of leaving
  // entries that get re-rejected on every mount forever. In an effect rather than the
  // initializer above: reading during render is fine, writing is not.
  useEffect(() => {
    if (!storageKey) return
    const preference = savedFiltersPreference(storageKey)
    const stored = preference.get()
    if (!stored) return
    const { kept, dropped } = pruneSavedFilters(stored, schema, fields, extraKeySet)
    if (dropped.length === 0) return
    // Saying so out loud: otherwise a developer who renamed a field sees a user's saved
    // filters quietly disappear and has no way to connect the two.
    console.warn(
      `[useUrlFilters] dropped saved filter(s) the schema no longer accepts: ${dropped.join(', ')} (storageKey "${storageKey}").`,
    )
    if (kept) preference.set(kept)
    else preference.clear()
    setSavedPreference(kept)
  }, [storageKey, schema, fields, extraKeySet])

  // React to toggle transitions:
  //   true  → false: reset URL filters to default (saved data in localStorage is preserved).
  //   false → true:  reapply the saved preference into the URL.
  const prevEnabledRef = useRef(preferencesEnabled)
  useEffect(() => {
    const wasEnabled = prevEnabledRef.current
    prevEnabledRef.current = preferencesEnabled
    if (wasEnabled === preferencesEnabled) return

    if (!preferencesEnabled) {
      // Toggle off: clear schema fields AND sibling-owned (sort) params back to
      // their defaults. Saved data in localStorage is preserved.
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const key of Object.keys(fields)) next.delete(key)
          for (const key of extraKeySet) next.delete(key)
          return next
        },
        { replace: true },
      )
      return
    }

    if (!storageKey || !savedPreference) return
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const key of Object.keys(fields)) {
          if (!excludeSet.has(key)) next.delete(key)
        }
        for (const key of extraKeySet) next.delete(key)
        for (const [k, v] of Object.entries(savedPreference)) {
          if ((k in fields && !excludeSet.has(k)) || extraKeySet.has(k)) next.set(k, v)
        }
        return next
      },
      { replace: true },
    )
  }, [preferencesEnabled, storageKey, savedPreference, fields, excludeSet, extraKeySet, setSearchParams])

  // Latest values for the restore effect to read without forcing it to re-run on every
  // change. The effect deliberately depends only on `location.key` so that *any* navigation
  // (including to the same URL) re-evaluates the restore decision.
  const restoreStateRef = useRef({
    storageKey,
    fields,
    defaults,
    excludeSet,
    extraKeySet,
    extraUrlHasValue,
    initialFilters,
    preferencesEnabled,
    savedPreference,
  })
  useEffect(() => {
    restoreStateRef.current = {
      storageKey,
      fields,
      defaults,
      excludeSet,
      extraKeySet,
      extraUrlHasValue,
      initialFilters,
      preferencesEnabled,
      savedPreference,
    }
  })

  useEffect(() => {
    // 'REPLACE' = our own internal `setSearchParams` (defaults to replace: true) and any
    // upstream navigation that explicitly used replace. Either way, we don't want to bounce
    // an internal write back into a restore loop.
    if (navigationType === NavigationType.Replace) return
    const {
      storageKey: sk,
      fields: currentFields,
      defaults: currentDefaults,
      excludeSet: currentExcludeSet,
      extraKeySet: currentExtraKeySet,
      extraUrlHasValue: currentExtraUrlHasValue,
      initialFilters: seed,
      preferencesEnabled: enabled,
      savedPreference: saved,
    } = restoreStateRef.current

    const params = new URLSearchParams(location.search)
    const urlHasFilter = Object.keys(currentFields).some((k) => params.has(k))
    // "URL wins" is keyed on schema fields only — an explicit `?sort=…` with no
    // filter fields still gets the preset / saved filters applied (and the
    // explicit sort in the URL wins over the snapshot's, handled below).
    if (urlHasFilter) return

    // Precedence on an empty URL: (1) a saved preference, (2) `initialFilters`, (3) nothing.
    if (sk && enabled && saved) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(saved)) {
            // Reconcile the saved snapshot with today's schema/excludes before writing it back:
            //   - `k in currentFields`: skip keys that aren't part of the current schema. Saved data may be
            //     stale (a previous session's schema had fields we no longer recognize), and
            //     we don't want to leak orphaned params into the URL.
            //   - `!currentExcludeSet.has(k)`: skip keys the caller now lists in `excludeFromPreferences`.
            //     `save()` already strips them, but the exclude list can grow after the fact —
            //     this honors the latest config rather than the snapshot's.
            if (k in currentFields && !currentExcludeSet.has(k)) next.set(k, v)
            // Sibling-owned (sort) params: apply the saved value unless the URL
            // already carries one of its own — the explicit URL sort wins.
            else if (currentExtraKeySet.has(k) && !currentExtraUrlHasValue) next.set(k, v)
          }
          return next
        },
        { replace: true },
      )
      return
    }

    if (seed && Object.keys(seed).length > 0) {
      setSearchParams(
        (prev) => {
          // Seed the preset as ACTIVE filters via the same strip-defaults discipline
          // as a write: a seeded value equal to its default adds nothing.
          const merged = { ...currentDefaults, ...seed }
          return writeToParams(currentFields, prev, merged, currentDefaults)
        },
        { replace: true },
      )
    }
  }, [location.key, location.search, navigationType, setSearchParams])

  const setFilters = useCallback(
    (updater: FiltersUpdater<T>, extendUpdate?: FiltersExtendUpdate) => {
      setSearchParams(
        (prev) => {
          const currentRaw = readRawFromParams(fields, prev)
          const currentFilters = schema.cast(currentRaw, { stripUnknown: true, assert: false }) as T
          const patch = typeof updater === 'function' ? updater(currentFilters) : updater
          const next = { ...currentFilters, ...patch } as Record<string, unknown>
          const result = writeToParams(fields, prev, next, defaults)
          extendUpdate?.(result)
          return result
        },
        { replace },
      )
    },
    [schema, fields, defaults, setSearchParams, replace],
  )

  const reset = useCallback(
    (extendUpdate?: FiltersExtendUpdate) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const key of Object.keys(fields)) next.delete(key)
          extendUpdate?.(next)
          return next
        },
        { replace },
      )
    },
    [fields, setSearchParams, replace],
  )

  const restore = useCallback(
    (extendUpdate?: FiltersExtendUpdate) => {
      if (!savedPreference) return
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const key of Object.keys(fields)) next.delete(key)
          for (const key of extraKeySet) next.delete(key)
          for (const [k, v] of Object.entries(savedPreference)) {
            if ((k in fields && !excludeSet.has(k)) || extraKeySet.has(k)) next.set(k, v)
          }
          extendUpdate?.(next)
          return next
        },
        { replace },
      )
    },
    [savedPreference, fields, excludeSet, extraKeySet, setSearchParams, replace],
  )

  const currentSerializedForPersist = useMemo(
    () => ({
      ...serializeFilters(fields, filters as Record<string, unknown>, defaults, excludeSet),
      ...(extraEntries ?? {}),
    }),
    [fields, filters, defaults, excludeSet, extraEntries],
  )

  const save = useCallback(() => {
    if (!storageKey) return
    const preference = savedFiltersPreference(storageKey)
    if (Object.keys(currentSerializedForPersist).length === 0) {
      preference.clear()
      setSavedPreference(null)
    } else {
      preference.set(currentSerializedForPersist)
      setSavedPreference(currentSerializedForPersist)
    }
    if (!preferencesEnabled) setPreferencesEnabled(true)
  }, [storageKey, currentSerializedForPersist, preferencesEnabled, setPreferencesEnabled])

  const hasFilters = useMemo(() => {
    for (const key of Object.keys(fields)) {
      if (!valuesEqual((filters as Record<string, unknown>)[key], defaults[key])) return true
    }
    return false
  }, [fields, filters, defaults])

  const matches = useMemo(() => {
    if (!savedPreference) return Object.keys(currentSerializedForPersist).length === 0
    return recordsEqual(savedPreference, currentSerializedForPersist)
  }, [savedPreference, currentSerializedForPersist])

  const preferences = useMemo<FiltersPreferences>(
    () => ({
      enabled: preferencesEnabled,
      setEnabled: setPreferencesEnabled,
      restore,
      save,
      matches,
    }),
    [preferencesEnabled, setPreferencesEnabled, restore, save, matches],
  )

  return [filters, setFilters, reset, preferences, hasFilters] as const
}
