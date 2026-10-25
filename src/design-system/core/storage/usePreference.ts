import { useCallback, useSyncExternalStore } from 'react'
import type { Preference } from './preferences'

/**
 * Read and write a {@link Preference} as React state. The value is `undefined` until
 * something is stored, so the default belongs at the call site (`value ?? true`).
 *
 * The value is shared by key, not by component: two components on the same
 * preference re-render together, and so does one in another tab, or one still
 * mounted when logout clears the preference out from under it. No provider and no
 * prop drilling.
 *
 * @example
 * const sidebarOpen = definePreference<boolean>({ key: 'sidebar-open', scope: 'device' })
 *
 * const [stored, setOpen] = usePreference(sidebarOpen)
 * const open = stored ?? true
 */
export const usePreference = <T>(
  preference: Preference<T>,
): [T | undefined, (value: T) => void] => {
  const value = useSyncExternalStore(preference.subscribe, preference.get, preference.get)
  const set = useCallback((next: T) => preference.set(next), [preference])
  return [value, set]
}
