import { useMemo, useRef } from 'react'
import type { BoundarySort, GetRowStyle, RowBoundary, RowPalette, RowStyle, SortModel } from './types'

/**
 * Resolved per-row visual state, as **two parallel arrays indexed by row** —
 * never an object per row. Both values handed to a row are primitives so the
 * row's `memo` comparison stays a shallow primitive compare; an object here
 * would re-render every row on every parent render and re-serialize each row's
 * style rule.
 */
export interface ResolvedRowStyles {
  /** Row tint, by row index. */
  palettes: (RowPalette | undefined)[]
  /**
   * Stripe colors for the rows that start a run, `'|'`-joined in channel order
   * — a string, not an array, so it compares by value. `undefined` when no row
   * stripes, in which case the array is never allocated at all.
   */
  boundaries: (string | undefined)[] | undefined
}

const matchesOne = <TRow,>(entry: BoundarySort<TRow>, active: SortModel<TRow> | null): boolean => {
  if (entry === null) return active === null
  if (typeof entry === 'string') return active?.name === entry
  return active?.name === entry.name && active.direction === entry.direction
}

/**
 * Whether a channel is meaningful under the grid's active sort. An absent
 * `sorted` is always meaningful; an absent `sortModel` and an explicit `null`
 * both mean unsorted.
 */
const matchesSort = <TRow,>(
  sorted: BoundarySort<TRow> | BoundarySort<TRow>[] | undefined,
  active: SortModel<TRow> | null,
): boolean => {
  if (sorted === undefined) return true
  if (Array.isArray(sorted)) {
    for (const entry of sorted) if (matchesOne(entry, active)) return true
    return false
  }
  return matchesOne(sorted, active)
}

export interface UseRowStylesOptions {
  /**
   * True when the grid holds one page of a larger set. Boundaries are then
   * dropped: a run changing at a page seam has nothing to compare against.
   */
  paginated: boolean
  /** True when rows render under group rows, whose seams a neighbour walk would cross. Boundaries are dropped. */
  grouped?: boolean
  /** True when at least one column declares `sorted: true`. */
  hasSortableColumn: boolean
}

/**
 * Resolve every row's tint and run boundaries in a single pass, memoized on
 * `(rows, getRowStyle, sortModel)`.
 *
 * Boundaries are inherently a statement about two adjacent rows, but the
 * consumer's callback is per row: it returns a comparable **group key** per
 * channel and the grid owns the neighbour walk, so "above the first row of a
 * run, never above row 0" cannot be written incorrectly at a call site and two
 * tables cannot disagree about where a rule belongs.
 *
 * Written as a hot loop — index loops, one reused scratch array, string
 * concatenation instead of `filter`/`map`/`join`, and nothing allocated for a
 * grid that only tints.
 */
export const useRowStyles = <TRow, TStyle extends RowStyle<TRow>>(
  rows: TRow[],
  getRowStyle: GetRowStyle<TRow, TStyle> | undefined,
  sortModel: SortModel<TRow> | null | undefined,
  { paginated, grouped = false, hasSortableColumn }: UseRowStylesOptions,
): ResolvedRowStyles | undefined => {
  // One warning per grid, per kind — never one per row.
  const warned = useRef({ paged: false, grouped: false, unsorted: false, unstable: false })

  // An inline arrow makes the consumer's own derivation (a date scan, a lookup)
  // run once per row on every render. Documentation isn't enough for a hard
  // requirement, so a changed identity over unchanged rows is reported.
  const identity = useRef<{ rows: TRow[]; fn: GetRowStyle<TRow, TStyle> } | undefined>(undefined)
  if (getRowStyle) {
    const prev = identity.current
    if (prev && prev.rows === rows && prev.fn !== getRowStyle && !warned.current.unstable) {
      warned.current.unstable = true
      console.error(
        '[DataGrid] `getRowStyle` changed identity while `rows` did not. Wrap it in `useCallback` ' +
          '(or hoist it to module scope) — an unstable identity re-runs the row-style pass on every render.',
      )
    }
    identity.current = { rows, fn: getRowStyle }
  }

  return useMemo(() => {
    if (!getRowStyle) return undefined

    const activeSort = sortModel ?? null
    const palettes = new Array<RowPalette | undefined>(rows.length)
    // Allocated only if some row actually stripes — a tint-only grid never pays.
    let boundaries: (string | undefined)[] | undefined
    // One scratch array reused for every row: read index `c` (the previous row's
    // key for that channel), then overwrite it with this row's. No per-row
    // allocation.
    const keys: unknown[] = []
    let hasPrev = false

    for (let i = 0; i < rows.length; i++) {
      const style = getRowStyle(rows[i])
      palettes[i] = style?.palette

      const declared = style?.boundary
      if (declared === undefined) {
        // Mixing channel counts across rows is a consumer bug; resetting is the
        // safe degradation, so the next row that declares channels starts a
        // fresh walk rather than comparing against a stale one.
        hasPrev = false
        continue
      }

      if (paginated) {
        if (!warned.current.paged) {
          warned.current.paged = true
          console.error(
            '[DataGrid] `getRowStyle` returned `boundary` on a paginated grid — stripes dropped. ' +
              'A run that changes at a page seam has no previous row to compare against.',
          )
        }
        continue
      }

      if (grouped) {
        if (!warned.current.grouped) {
          warned.current.grouped = true
          console.error(
            '[DataGrid] `getRowStyle` returned `boundary` on a grouped grid — stripes dropped. ' +
              'Consecutive rows can sit in different groups, so a run would be compared across a group row.',
          )
        }
        continue
      }

      // Branch instead of normalizing to an array: a single-channel row is the
      // common case and must not allocate one.
      let list: RowBoundary<TRow>[] | undefined
      let single: RowBoundary<TRow> | undefined
      if (Array.isArray(declared)) list = declared
      else single = declared

      const count = list ? list.length : 1
      let stripe = ''

      for (let c = 0; c < count; c++) {
        const channel = list ? list[c] : single
        if (channel === undefined) continue
        if (channel.sorted === undefined && hasSortableColumn && !warned.current.unsorted) {
          warned.current.unsorted = true
          console.error(
            '[DataGrid] a boundary channel declares no `sorted` on a grid with sortable columns. ' +
              'Runs are defined by rendered adjacency, so under another sort the stripes scatter — ' +
              'declare the sort states the channel is meaningful under.',
          )
        }
        // The sort check runs only for a key that actually changed — a handful
        // of rows, not all of them.
        if (hasPrev && !Object.is(channel.group, keys[c]) && matchesSort(channel.sorted, activeSort)) {
          const key = channel.palette ?? 'primary'
          stripe = stripe === '' ? key : `${stripe}|${key}`
        }
        // Every channel is recorded, active or not, so positions stay aligned.
        keys[c] = channel.group
      }

      if (stripe !== '') {
        boundaries ??= new Array<string | undefined>(rows.length)
        boundaries[i] = stripe
      }
      hasPrev = true
    }

    return { palettes, boundaries }
    // `sortModel` matters: changing the sort can activate or silence a channel.
    // Sorting already re-orders or re-fetches `rows`, so this adds no pass that
    // wasn't happening anyway.
  }, [rows, getRowStyle, sortModel, paginated, grouped, hasSortableColumn])
}
