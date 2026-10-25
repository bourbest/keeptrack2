import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { currentHistoryIndex, recordHistoryEntry } from './navHistory'

/**
 * Records each visited location (`pathname + search`) against its router history
 * index, so `useHybridBack` can tell where `navigate(-1)` would land. Mount once
 * near the app root (inside the Router) via `<LocationHistoryTracker />`.
 *
 * Because list filter/pagination updates use `replace` (same history index), the
 * map keeps the LATEST URL for an entry — so backing into a list restores the
 * filters exactly as they were left.
 */
export const useLocationHistoryTracker = (): void => {
  const { pathname, search } = useLocation()
  useEffect(() => {
    const idx = currentHistoryIndex()
    if (idx !== undefined) recordHistoryEntry(idx, `${pathname}${search}`)
  }, [pathname, search])
}
