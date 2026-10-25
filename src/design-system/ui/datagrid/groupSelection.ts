import type { Group, RowId, SelectionModel } from './types'

export type GroupCheck = 'checked' | 'mixed' | 'none' | 'disabled'

const selectableIds = <TRow,>(
  group: Group<TRow>,
  getId: (row: TRow) => RowId,
  isRowSelectable?: (row: TRow) => boolean,
): RowId[] => group.rows.filter((row) => (isRowSelectable ? isRowSelectable(row) : true)).map(getId)

/** A group reads checked when every child it can select is selected; it ignores the rest. */
export const groupCheckState = <TRow,>(
  group: Group<TRow>,
  selected: ReadonlySet<RowId>,
  getId: (row: TRow) => RowId,
  isRowSelectable?: (row: TRow) => boolean,
): GroupCheck => {
  const ids = selectableIds(group, getId, isRowSelectable)
  if (ids.length === 0) return 'disabled'
  const count = ids.filter((id) => selected.has(id)).length
  if (count === 0) return 'none'
  return count === ids.length ? 'checked' : 'mixed'
}

export const selectedGroupKeys = <TRow,>(
  groups: Group<TRow>[],
  model: SelectionModel,
  getId: (row: TRow) => RowId,
  isRowSelectable?: (row: TRow) => boolean,
): string[] => {
  const selected = new Set(model)
  return groups.filter((g) => groupCheckState(g, selected, getId, isRowSelectable) === 'checked').map((g) => g.key)
}

/** Fully selected → clear its children; otherwise add the ones missing. */
export const toggleGroup = <TRow,>(
  group: Group<TRow>,
  model: SelectionModel,
  getId: (row: TRow) => RowId,
  isRowSelectable?: (row: TRow) => boolean,
): RowId[] => {
  const ids = selectableIds(group, getId, isRowSelectable)
  const selected = new Set(model)
  if (ids.every((id) => selected.has(id))) {
    const drop = new Set(ids)
    return model.filter((id) => !drop.has(id))
  }
  return [...model, ...ids.filter((id) => !selected.has(id))]
}
