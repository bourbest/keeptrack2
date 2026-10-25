import { useCallback, useState } from 'react'

const NONE: ReadonlySet<string> = new Set()

/**
 * Checked rows of a table, among `selectableIds`: a row that leaves the list or can no longer be selected drops out of
 * the selection by itself.
 */
export const useSelection = (selectableIds: readonly string[]) => {
  const [checkedIds, setCheckedIds] = useState(NONE)
  const selectedIds: ReadonlySet<string> = new Set(selectableIds.filter((id) => checkedIds.has(id)))
  const isAllSelected = selectableIds.length > 0 && selectedIds.size === selectableIds.length

  const toggle = useCallback(
    (id: string) =>
      setCheckedIds((previous) => {
        const next = new Set(previous)
        if (!next.delete(id)) next.add(id)
        return next
      }),
    [],
  )

  const toggleAll = useCallback(
    () => setCheckedIds(isAllSelected ? NONE : new Set(selectableIds)),
    [isAllSelected, selectableIds],
  )

  const clear = useCallback(() => setCheckedIds(NONE), [])

  return { selectedIds, isAllSelected, toggle, toggleAll, clear }
}
