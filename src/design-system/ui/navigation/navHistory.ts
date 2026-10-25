/**
 * Session-scoped map of router history index → full path (pathname + search).
 *
 * The browser never exposes a previous entry's URL, so the hybrid-back pattern
 * records it here. Persisted to `sessionStorage` so it survives a reload within
 * the same tab. All access is guarded for environments without `sessionStorage`.
 */
const STORAGE_KEY = '@ds/ui:navHistory'

type HistoryMap = Record<number, string>

/**
 * Cap on retained entries — guards against unbounded growth over a long session.
 * Hybrid-back only ever reads the immediately previous index, so keeping the most
 * recent N indices is far more than enough.
 */
const MAX_ENTRIES = 50

const read = (): HistoryMap => {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as HistoryMap) : {}
  } catch {
    return {}
  }
}

const write = (map: HistoryMap): void => {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    /* sessionStorage unavailable / over quota — degrade silently */
  }
}

/** Record the full path (`pathname + search`) for a given history index. */
export const recordHistoryEntry = (idx: number, path: string): void => {
  const map = read()
  if (map[idx] === path) return
  map[idx] = path
  // Evict the oldest (lowest) indices once the cap is exceeded, keeping the most
  // recent MAX_ENTRIES — prevents the session map from growing without bound.
  const indices = Object.keys(map).map(Number)
  if (indices.length > MAX_ENTRIES) {
    for (const stale of indices.sort((a, b) => a - b).slice(0, indices.length - MAX_ENTRIES)) {
      delete map[stale]
    }
  }
  write(map)
}

/** The full path recorded for a history index, or `undefined` if unknown. */
export const getHistoryEntry = (idx: number): string | undefined => read()[idx]

/**
 * The router history index of the current entry. React Router stores it on
 * `window.history.state.idx`; `undefined` when there is no router state.
 */
export const currentHistoryIndex = (): number | undefined => {
  if (typeof window === 'undefined') return undefined
  const idx = (window.history.state as { idx?: number } | null)?.idx
  return typeof idx === 'number' ? idx : undefined
}
