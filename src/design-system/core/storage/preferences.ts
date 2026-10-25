/**
 * Persisted preferences, and the one place that knows how to wipe the ones that
 * belong to the signed-in user. `usePreference` (same module) is the React binding.
 *
 * Every persisted key goes through {@link definePreference}, which namespaces it by
 * **scope**. That namespace is what makes {@link clearUserPreferences} possible: on
 * logout it sweeps storage by prefix rather than working from a list of keys, so a
 * preference saved by a page the user never opened this session still gets cleared.
 * A registry of keys alone could not do that — it only ever knows what the current
 * session happened to touch.
 */

/**
 * Who a preference belongs to, which decides whether logout wipes it.
 *
 * - `'user'` *(default)* — the signed-in person's data: saved filters, a selected
 *   company, a dismissed hint. **Cleared on logout.** The default is deliberate:
 *   a new preference is user data until someone says otherwise, so forgetting to
 *   think about it leaves data being cleared rather than leaking to the next
 *   person on the machine.
 * - `'device'` — belongs to the browser, not the person: language, whether a rail
 *   is collapsed. Survives logout, because clearing it is a small annoyance to the
 *   next session and reveals nothing about the last one.
 */
export type PreferenceScope = 'user' | 'device'

/** Which store backs the preference. `'session'` dies with the tab. */
export type PreferenceArea = 'local' | 'session'

const PREFIX: Record<PreferenceScope, string> = { user: 'if:u:', device: 'if:d:' }

export interface PreferenceDefinition<T> {
  /**
   * Identity of the preference, *unprefixed* — `'merchants-filters'`. Namespacing is
   * applied for you, so never write `'if:u:'` yourself. Include whatever makes it
   * unique (a page, a grid); two features sharing a key share a value.
   */
  key: string
  /** Defaults to `'user'` — see {@link PreferenceScope}. */
  scope?: PreferenceScope
  /** Defaults to `'local'`. */
  area?: PreferenceArea
  /** Defaults to `JSON.parse`. Throw or return `undefined` for "nothing usable stored". */
  parse?: (raw: string) => T | undefined
  /** Defaults to `JSON.stringify`. */
  serialize?: (value: T) => string
}

export interface Preference<T> {
  /** The full, namespaced key actually used in storage. Exposed for tests and debugging. */
  readonly storageKey: string
  readonly scope: PreferenceScope
  /** The stored value, or `undefined` when nothing is stored (or it won't parse). */
  get: () => T | undefined
  set: (value: T) => void
  /** Removes the stored value; `get()` returns the fallback again. */
  clear: () => void
  /**
   * Called whenever this preference changes — in this tab, in another tab, or
   * because logout cleared it. Returns an unsubscribe. Shaped for
   * `useSyncExternalStore`.
   */
  subscribe: (listener: () => void) => () => void
}

/** What we know about every key ever defined: enough to sweep and to flush caches. */
interface RegisteredKey {
  scope: PreferenceScope
  area: PreferenceArea
}

const registry = new Map<string, RegisteredKey>()
// One `Preference` object per key, so calling `definePreference` during render returns
// a *stable* instance: `useSyncExternalStore` resubscribes whenever `subscribe`
// changes identity, which a fresh object every render would trigger on every render.
// The first definition of a key wins its `parse` / `serialize`.
const instances = new Map<string, Preference<unknown>>()
// Values are cached per key rather than per `Preference` instance, so a key defined
// in two places (a render-time definition on two pages) stays one value with one set
// of listeners. Presence in the map is what marks "already read" — a cached
// `undefined` means "read, and nothing usable is stored".
const valueCache = new Map<string, unknown>()
const listeners = new Map<string, Set<() => void>>()

/** Storage access degrades to a no-op rather than throwing: private mode, quota, SSR. */
const store = (area: PreferenceArea): Storage | null => {
  try {
    if (typeof window === 'undefined') return null
    return area === 'local' ? window.localStorage : window.sessionStorage
  } catch {
    return null
  }
}

const readRaw = (area: PreferenceArea, storageKey: string): string | null => {
  try {
    return store(area)?.getItem(storageKey) ?? null
  } catch {
    return null
  }
}

const notify = (storageKey: string): void => {
  listeners.get(storageKey)?.forEach((listener) => listener())
}

/** Drop the memoized value so the next `get()` re-reads storage, then wake listeners. */
const invalidate = (storageKey: string): void => {
  valueCache.delete(storageKey)
  notify(storageKey)
}

// One `storage` listener for every preference: it fires in *other* tabs, so a
// preference changed or logged out elsewhere converges here instead of going stale.
let crossTabAttached = false
const attachCrossTab = (): void => {
  if (crossTabAttached || typeof window === 'undefined') return
  crossTabAttached = true
  window.addEventListener('storage', (event) => {
    // A cleared store (`key === null`) means someone called `clear()` on the whole
    // thing — treat every key we know as suspect.
    if (event.key === null) {
      registry.forEach((_, storageKey) => invalidate(storageKey))
      return
    }
    if (registry.has(event.key)) invalidate(event.key)
  })
}

/**
 * Declare a persisted preference. Idempotent per key and returns the **same instance**
 * each time, so it is fine to call during render for a preference whose key is only
 * known at runtime (a per-page or per-record key).
 *
 * @example
 * const selectedCompany = definePreference<string>({ key: 'selected-company' })
 *
 * selectedCompany.set('1042')        // → localStorage['if:u:selected-company']
 * selectedCompany.get() ?? 'none'    // the caller owns the default
 */
export const definePreference = <T>(definition: PreferenceDefinition<T>): Preference<T> => {
  const { key, scope = 'user', area = 'local', parse, serialize } = definition
  const storageKey = PREFIX[scope] + key

  const existing = registry.get(storageKey)
  if (existing && (existing.scope !== scope || existing.area !== area)) {
    // Comparing the definitions (not merely "seen before") keeps this quiet under
    // HMR, which re-registers the same key with the same shape on every reload.
    console.error(
      `[preferences] "${key}" is defined twice with different storage: ${existing.scope}/${existing.area} vs ${scope}/${area}. One of them will read the other's value.`,
    )
  }
  registry.set(storageKey, { scope, area })
  attachCrossTab()

  const cached = instances.get(storageKey)
  if (cached) return cached as Preference<T>

  const get = (): T | undefined => {
    if (valueCache.has(storageKey)) return valueCache.get(storageKey) as T | undefined
    const raw = readRaw(area, storageKey)
    let value: T | undefined
    if (raw !== null) {
      try {
        value = parse ? parse(raw) : (JSON.parse(raw) as T)
      } catch {
        // Unparseable — a format change, or someone editing devtools. Read as absent
        // rather than throwing on a page that only wanted a preference.
        value = undefined
      }
      // A stored value `parse` rejects is not just unusable, it is *stale*: leaving it
      // there means re-examining and re-rejecting it on every read, forever, and it
      // still counts against quota. Drop it so storage converges on what is readable.
      if (value === undefined) {
        try {
          store(area)?.removeItem(storageKey)
        } catch {
          /* ignore */
        }
      }
    }
    valueCache.set(storageKey, value)
    return value
  }

  const set = (value: T): void => {
    valueCache.set(storageKey, value)
    try {
      store(area)?.setItem(storageKey, serialize ? serialize(value) : JSON.stringify(value))
    } catch {
      /* unavailable or over quota — the in-memory value still applies for this session */
    }
    notify(storageKey)
  }

  const clear = (): void => {
    valueCache.delete(storageKey)
    try {
      store(area)?.removeItem(storageKey)
    } catch {
      /* ignore */
    }
    notify(storageKey)
  }

  const subscribe = (listener: () => void): (() => void) => {
    let set_ = listeners.get(storageKey)
    if (!set_) {
      set_ = new Set()
      listeners.set(storageKey, set_)
    }
    set_.add(listener)
    return () => {
      set_.delete(listener)
      if (set_.size === 0) listeners.delete(storageKey)
    }
  }

  const preference: Preference<T> = { storageKey, scope, get, set, clear, subscribe }
  instances.set(storageKey, preference as Preference<unknown>)
  return preference
}

/**
 * Wipe every `'user'`-scoped preference. Called for you at the start of logout — an
 * app should not need to remember its own keys.
 *
 * Works by **prefix sweep**, so it also removes preferences this session never read:
 * a saved filter set from a page the user opened last week is still theirs, and still
 * goes. Anything outside the namespace is left alone, which is what keeps it from
 * touching MSAL's cache (it shares `localStorage`) or the language.
 *
 * In-memory caches are dropped and subscribers notified, so a component still mounted
 * re-reads and shows its default rather than the previous user's value.
 */
export const clearUserPreferences = (): void => {
  const swept = new Set<string>()

  for (const area of ['local', 'session'] as const) {
    const backing = store(area)
    if (!backing) continue
    try {
      // Collect first: removing while iterating by index re-indexes the store.
      const doomed: string[] = []
      for (let i = 0; i < backing.length; i++) {
        const storageKey = backing.key(i)
        if (storageKey?.startsWith(PREFIX.user)) doomed.push(storageKey)
      }
      doomed.forEach((storageKey) => {
        backing.removeItem(storageKey)
        swept.add(storageKey)
      })
    } catch {
      /* unavailable — nothing to sweep */
    }
  }

  // Registered user keys that held no stored value still need their cache dropped:
  // a component may be holding a value that was only ever set in memory.
  registry.forEach((entry, storageKey) => {
    if (entry.scope === 'user') swept.add(storageKey)
  })
  swept.forEach(invalidate)
}

/** Test seam: forget every registration, cache and listener. Not for app code. */
export const resetPreferencesForTest = (): void => {
  registry.clear()
  instances.clear()
  valueCache.clear()
  listeners.clear()
}
