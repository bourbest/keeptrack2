import { createContext, useContext } from 'react'
import type { AppInitStore } from './store'

// Required context: no `NOOP` default (unlike `LoadingStoreContext`). App init is
// a root-level concern always present in a real app, so a missing `<AppLoader>` is
// a wiring bug we want loud — the same strict-accessor convention as `useUserContext`.
export const AppInitStoreContext = createContext<AppInitStore | null>(null)

export const useAppInitStore = (): AppInitStore => {
  const store = useContext(AppInitStoreContext)
  if (!store) throw new Error('useAppInitTask was used outside of an <AppLoader>.')
  return store
}
