import { useEffect, useId } from 'react'
import { useAppInitStore } from './context'

/**
 * Hold the app-init splash open while `ready` is false. Call once in any
 * provider/component beneath an `<AppLoader>`; the splash stays up until every
 * registered task reports ready. Throws if no `<AppLoader>` is mounted above.
 * `label` is shown only in the `timeout` dev warning.
 *
 * Mirrors `useReportFieldLoading`, inverted to readiness. One source id per call
 * site (`useId`), so the same provider rendered twice reports independently.
 * Unmounting always clears the task, so a torn-down provider never pins the splash.
 */
export function useAppInitTask(ready: boolean, label?: string): void {
  const store = useAppInitStore() // throws without an <AppLoader> ancestor
  const id = useId()
  useEffect(() => {
    store.set(id, !ready, label)
    return () => store.set(id, false)
  }, [store, id, ready, label])
}
