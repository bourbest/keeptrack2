// App-init registry. A direct sibling of `createLoadingStore`
// (components/FieldReadyGate/loadingStore.tsx), tracking **pending** init tasks
// instead of field loading. Each call site owns one id (`useId`); the splash is
// held open while any id is pending. `label` is carried only for the `timeout`
// diagnostic — identity is always the id.
export interface AppInitStore {
  subscribe: (listener: () => void) => () => void
  isAnyPending: () => boolean
  /** Labels (falling back to the id) of tasks still pending — for the `timeout` dev warning. */
  pendingLabels: () => string[]
  set: (id: string, pending: boolean, label?: string) => void
}

export const createAppInitStore = (): AppInitStore => {
  const pending = new Set<string>()
  const labels = new Map<string, string>()
  const listeners = new Set<() => void>()

  return {
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    isAnyPending: () => pending.size > 0,
    pendingLabels: () => [...pending].map((id) => labels.get(id) ?? id),
    set: (id, isPending, label) => {
      if (label !== undefined) labels.set(id, label)
      if (pending.has(id) === isPending) return
      if (isPending) pending.add(id)
      else pending.delete(id)
      listeners.forEach((l) => l())
    },
  }
}
