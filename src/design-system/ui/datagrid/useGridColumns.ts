import { useMemo } from 'react'
import { columnTypeRegistry, resolveColumnType } from './columnTypes'
import type { Align, ColumnDef, ColumnType, ColumnVisibilityModel } from './types'

/**
 * Body-row height. Body rows are pinned to this as a minimum and short pages
 * are padded with filler rows of this height, so the grid keeps a constant
 * height across pages — the footer never shifts on navigation. Tall cells
 * (e.g. `titleSubtitle`) grow past it without clipping.
 *
 * Derived from the control scale rather than chosen by eye: a row must fit the
 * `small` icon button used for row actions plus symmetric padding.
 * `CONTROL_HEIGHTS.small.desktop` (32) + 2×10.
 */
export const ROW_HEIGHT = 52

/**
 * Body-row height under `dense`. Same 32px control plus 2×4 — and exactly
 * `CONTROL_HEIGHTS.small.touch`, so a dense row is never smaller than a touch
 * target.
 */
export const DENSE_ROW_HEIGHT = 40

export interface ResolvedColumn<TRow> {
  column: ColumnDef<TRow>
  type: ColumnType
  align: Align
  pinned: boolean
  pinSide: 'left' | 'right'
  /** Distance in px from the pinned side (left/right). */
  pinOffset: number
  isAction: boolean
}

const parseWidth = (w: number | string | undefined): number => {
  if (typeof w === 'number') return w
  if (typeof w === 'string') {
    const n = parseFloat(w)
    return Number.isNaN(n) ? 0 : n
  }
  return 0
}

const isVisible = (name: string, model: ColumnVisibilityModel | undefined): boolean =>
  model?.[name] !== false

/**
 * Resolve the visible columns and their layout (type, alignment, pin side and
 * offset) once per `(columns, visibilityModel)` change. Pin offsets are a single
 * math pass over the declared `width`s — see "Optimisations".
 */
export const useGridColumns = <TRow,>(
  columns: ColumnDef<TRow>[],
  visibilityModel: ColumnVisibilityModel | undefined,
): ResolvedColumn<TRow>[] =>
  useMemo(() => {
    const visible = columns.filter((c) => isVisible(c.name, visibilityModel))

    const resolved: ResolvedColumn<TRow>[] = visible.map((column) => {
      const type = resolveColumnType(column.type)
      const behavior = columnTypeRegistry[type]
      const isAction = type === 'action'

      let pinned = column.pinned === true
      if (pinned && parseWidth(column.width) === 0) {
        console.error(
          `[DataGrid] pinned column "${column.name}" must declare a literal numeric/px width; falling back to unpinned.`,
        )
        pinned = false
      }

      return {
        column,
        type,
        align: column.align ?? behavior.defaultAlign ?? 'left',
        pinned,
        pinSide: behavior.pinSide ?? 'left',
        pinOffset: 0,
        isAction,
      }
    })

    // Left pin offsets accumulate from the left edge inward.
    let leftRunning = 0
    for (const r of resolved) {
      if (r.pinned && r.pinSide === 'left') {
        r.pinOffset = leftRunning
        leftRunning += parseWidth(r.column.width)
      }
    }

    // Right pin offsets accumulate from the right edge inward.
    let rightRunning = 0
    for (let i = resolved.length - 1; i >= 0; i--) {
      const r = resolved[i]
      if (r.pinned && r.pinSide === 'right') {
        r.pinOffset = rightRunning
        rightRunning += parseWidth(r.column.width)
      }
    }

    return resolved
  }, [columns, visibilityModel])
