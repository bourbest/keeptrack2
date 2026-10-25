import { Checkbox, IconButton } from '@mui/material'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import { CellContent } from './cells/CellContent'
import { isEmptyValue } from './cells/cellHelpers'
import type { GroupCheck } from './groupSelection'
import type { Align, ColumnDef, Group } from './types'

// A group header's controls belong to the group, never to a row or card under it.
const stop = (event: MouseEvent) => event.stopPropagation()

export const GroupCheckbox = ({ groupIndex, check, onToggle }: { groupIndex: number; check: GroupCheck; onToggle: () => void }) => {
  const { t } = useTranslation('global')
  return (
    <Checkbox
      checked={check === 'checked'}
      indeterminate={check === 'mixed'}
      disabled={check === 'disabled'}
      slotProps={{ input: { 'aria-label': t('dataGrid.selectGroup', { groupIndex }) } }}
      onClick={(event) => {
        stop(event)
        onToggle()
      }}
    />
  )
}

export const GroupToggle = ({ groupIndex, open, onToggle }: { groupIndex: number; open: boolean; onToggle: () => void }) => {
  const { t } = useTranslation('global')
  return (
    <IconButton
      size="small"
      aria-expanded={open}
      aria-label={t(open ? 'dataGrid.collapseGroup' : 'dataGrid.expandGroup', { groupIndex })}
      onClick={(event) => {
        stop(event)
        onToggle()
      }}
    >
      <Icon icon={open ? ChevronDown : ChevronRight} size="sm" />
    </IconButton>
  )
}

export const groupValueOf = <TRow,>(group: Group<TRow>, column: ColumnDef<TRow>): unknown => {
  const value = column.type === 'action' ? null : group.values?.[column.name]
  return isEmptyValue(value) ? null : value
}

/** Whether the group gives this column a value. */
export const hasGroupValue = <TRow,>(group: Group<TRow>, column: ColumnDef<TRow>): boolean =>
  groupValueOf(group, column) !== null

/**
 * A group value through the column's own type cell, so it formats like the column's
 * rows. Every per-row hook is stripped: they're written for a row, and this is a group.
 */
export const GroupValue = <TRow,>({ group, column, align }: { group: Group<TRow>; column: ColumnDef<TRow>; align: Align }) => {
  const value = groupValueOf(group, column)
  if (value === null) return null
  const valueColumn = Object.assign({}, column, {
    getValue: () => value,
    renderCell: undefined,
    getFormatted: undefined,
    getTooltip: undefined,
    emptyPlaceholder: undefined,
    href: undefined,
    subtitle: undefined,
    getSubtitle: () => null,
    subtitlePrefix: undefined,
    subtitleEmptyPlaceholder: undefined,
    getState: undefined,
    getSteps: undefined,
  }) as ColumnDef<TRow>
  // A neutral row: anything per-row that slips through reads nothing, and an empty group renders like a full one.
  return <CellContent row={{} as TRow} column={valueColumn} align={align} />
}
