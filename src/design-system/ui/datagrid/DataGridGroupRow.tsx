import { Box, Stack, TableRow, styled, type TableRowProps } from '@mui/material'
import type { FC } from 'react'
import { schemePalette } from '../theme/vars'
import { GroupCheckbox, GroupToggle, GroupValue, groupValueOf } from './DataGridGroupControls'
import { bodyCellLayout } from './DataGridRow'
import type { GroupCheck } from './groupSelection'
import { BodyCell, ROW_BG_VAR, ROW_OVERLAY_VAR, TRUNCATE, ToggleCell } from './styled'
import type { Group } from './types'
import type { ResolvedColumn } from './useGridColumns'

const GroupRowRoot: FC<TableRowProps & { selected?: boolean }> = styled(TableRow, {
  shouldForwardProp: (prop) => prop !== 'selected',
})<{ selected?: boolean }>(({ theme, selected }) => {
  const palette = schemePalette(theme)
  const overlay = selected ? `linear-gradient(${palette.action.selected}, ${palette.action.selected})` : 'none'
  return {
    // Pinned cells read these, so they stay opaque in the recessed colour.
    [ROW_BG_VAR]: palette.background.sunken,
    [ROW_OVERLAY_VAR]: overlay,
    backgroundColor: `var(${ROW_BG_VAR})`,
    backgroundImage: `var(${ROW_OVERLAY_VAR})`,
    // The row's click folds the group, as a row's click opens its detail.
    cursor: 'pointer',
    userSelect: 'none',
  }
})

export interface DataGridGroupRowProps<TRow> {
  group: Group<TRow>
  /** 1-based position among the groups: names the controls. */
  groupIndex: number
  columns: ResolvedColumn<TRow>[]
  /** The grid has a selection column: the group checkbox moves into it. */
  selectionColumn: boolean
  /** The grid has a detail column: left empty, its chevrons mean row detail. */
  detailColumn: boolean
  dense: boolean
  /** Undefined when the grid offers no group checkbox. */
  check?: GroupCheck
  open: boolean
  onToggleOpen: (key: string) => void
  onToggleSelect: (group: Group<TRow>) => void
}

/** A group's row: one cell per column, like its children; the controls lead the first data cell. */
export const DataGridGroupRow = <TRow,>({
  group,
  groupIndex,
  columns,
  selectionColumn,
  detailColumn,
  dense,
  check,
  open,
  onToggleOpen,
  onToggleSelect,
}: DataGridGroupRowProps<TRow>) => {
  const checkbox = check !== undefined && (
    <GroupCheckbox groupIndex={groupIndex} check={check} onToggle={() => onToggleSelect(group)} />
  )
  return (
    <GroupRowRoot selected={check === 'checked'} onClick={() => onToggleOpen(group.key)}>
      {selectionColumn && <ToggleCell dense={dense}>{checkbox}</ToggleCell>}
      {detailColumn && <ToggleCell dense={dense} />}
      {columns.map((r, i) => {
        const layout = bodyCellLayout(r, () => groupValueOf(group, r.column))
        const lead = i === 0
        return (
          <BodyCell
            key={r.column.name}
            cellAlign={r.align}
            // The lead cell truncates its value, not the cell: an ellipsis cell would clip the controls.
            ellipsis={!lead && layout.ellipsis}
            adjusted={layout.adjusted}
            actionCell={layout.actionCell}
            dense={dense}
            pinned={r.pinned}
            pinSide={r.pinSide}
            pinOffset={r.pinOffset}
            title={lead ? undefined : layout.title}
            sx={lead && layout.ellipsis ? { maxWidth: 0 } : undefined}
          >
            {lead ? (
              <Stack direction="row" alignItems="center" spacing={0.5}>
                {!selectionColumn && checkbox}
                <GroupToggle groupIndex={groupIndex} open={open} onToggle={() => onToggleOpen(group.key)} />
                {/* The column's own alignment still holds for its value, after the controls. */}
                <Box
                  title={layout.title}
                  sx={{ flex: 1, minWidth: 0, textAlign: r.align, ...(layout.ellipsis && TRUNCATE) }}
                >
                  <GroupValue group={group} column={r.column} align={r.align} />
                </Box>
              </Stack>
            ) : (
              <GroupValue group={group} column={r.column} align={r.align} />
            )}
          </BodyCell>
        )
      })}
    </GroupRowRoot>
  )
}
