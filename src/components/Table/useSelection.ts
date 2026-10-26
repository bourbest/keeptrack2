import { useCallback, useState } from 'react'

const NONE: ReadonlySet<string> = new Set()

interface CheckboxSelection {
  selectedIds: ReadonlySet<string>
  isAllSelected: boolean
  toggle: (id: string) => void
  toggleAll: () => void
}

/** The header's "select all" checkbox and a row's checkbox, spread on `Checkbox`; a row not selectable is disabled. */
export const getCheckboxProps = (selection: CheckboxSelection, selectableIds: readonly string[]) => ({
  allCheckboxProps: (label: string) => ({
    checked: selection.isAllSelected,
    indeterminate: selection.selectedIds.size > 0 && !selection.isAllSelected,
    disabled: selectableIds.length === 0,
    onChange: selection.toggleAll,
    slotProps: { input: { 'aria-label': label } },
  }),
  rowCheckboxProps: (id: string, label: string) => ({
    checked: selection.selectedIds.has(id),
    disabled: !selectableIds.includes(id),
    onChange: () => selection.toggle(id),
    slotProps: { input: { 'aria-label': label } },
  }),
})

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
  const state = { selectedIds, isAllSelected, toggle, toggleAll, clear }

  return { ...state, ...getCheckboxProps(state, selectableIds) }
}
