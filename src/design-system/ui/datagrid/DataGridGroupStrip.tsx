import { Box, Stack, styled } from '@mui/material'
import { schemePalette } from '../theme/vars'
import { CHIP_HEIGHT, controlBlockOverhang } from '../theme/controlSizes'
import { Caption } from '../typography'
import type { CardLayout } from './cardLayout'
import { GroupCheckbox, GroupToggle, GroupValue, hasGroupValue } from './DataGridGroupControls'
import type { GroupCheck } from './groupSelection'
import { TRUNCATE } from './styled'
import type { Group } from './types'
import type { ResolvedColumn } from './useGridColumns'

// On the page background, not a card: it heads the cards rather than being one.
// Sticky below the app chrome so the group stays named while its cards scroll by.
const Strip = styled('div', {
  shouldForwardProp: (prop) => prop !== 'selected' && prop !== 'stickyTop',
})<{ selected: boolean; stickyTop: string }>(({ theme, selected, stickyTop }) => {
  const palette = schemePalette(theme)
  return {
    position: 'sticky',
    top: stickyTop,
    zIndex: 1,
    // The strip's click folds the group, like the chevron; its controls stop their own clicks.
    cursor: 'pointer',
    userSelect: 'none',
    backgroundColor: palette.background.default,
    borderRadius: theme.shape.borderRadius,
    paddingInline: theme.spacing(0.5),
    ...(selected && { backgroundImage: `linear-gradient(${palette.action.selected}, ${palette.action.selected})` }),
  }
})

// One line of text tall: the checkbox and chevron overhang it rather than growing it,
// the same seating as the card header's row 1.
const STRIP_LINE = `${CHIP_HEIGHT}px`
const StripRow = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: theme.spacing(0.5),
  minWidth: 0,
  paddingBlock: theme.spacing(1),
  '& .MuiCheckbox-root': controlBlockOverhang(theme, 'medium', STRIP_LINE),
  '& .MuiIconButton-root': controlBlockOverhang(theme, 'small', STRIP_LINE),
}))

export interface DataGridGroupStripProps<TRow> {
  group: Group<TRow>
  /** 1-based position among the groups: names the controls. */
  groupIndex: number
  columns: ResolvedColumn<TRow>[]
  /** The cards' layout: row 1 takes the column a card titles with. */
  layout: CardLayout<TRow>
  check?: GroupCheck
  open: boolean
  stickyTop: string
  onToggleOpen: (key: string) => void
  onToggleSelect: (group: Group<TRow>) => void
}

/** Checkbox · chevron · the title (else reference) value; every other group value beneath as label and value. */
export const DataGridGroupStrip = <TRow,>({
  group,
  groupIndex,
  columns,
  layout,
  check,
  open,
  stickyTop,
  onToggleOpen,
  onToggleSelect,
}: DataGridGroupStripProps<TRow>) => {
  const titleColumn = layout.title ?? layout.reference
  // Cards drop `hiddenInCard` columns, so their strip drops those values too.
  const beneath = columns.filter(
    (r) => r.column.name !== titleColumn?.column.name && r.column.hiddenInCard !== true && hasGroupValue(group, r.column),
  )
  return (
    <Strip data-group-strip selected={check === 'checked'} stickyTop={stickyTop} onClick={() => onToggleOpen(group.key)}>
      <StripRow>
        {check !== undefined && <GroupCheckbox groupIndex={groupIndex} check={check} onToggle={() => onToggleSelect(group)} />}
        <GroupToggle groupIndex={groupIndex} open={open} onToggle={() => onToggleOpen(group.key)} />
        {titleColumn && (
          // A `titleSubtitle` value nests its line in blocks, which must cut it themselves.
          <Box data-group-title sx={{ flex: 1, ...TRUNCATE, '& div': { overflow: 'hidden', textOverflow: 'ellipsis' } }}>
            <GroupValue group={group} column={titleColumn.column} align="left" />
          </Box>
        )}
      </StripRow>
      {beneath.length > 0 && (
        <Stack data-group-values direction="row" flexWrap="wrap" columnGap={2} sx={{ pb: 0.5 }}>
          {beneath.map((r) => (
            <Box key={r.column.name} sx={{ display: 'inline-flex', gap: 0.5, alignItems: 'baseline' }}>
              <Caption>{r.column.header ?? r.column.name}</Caption>
              <GroupValue group={group} column={r.column} align="left" />
            </Box>
          ))}
        </Stack>
      )}
    </Strip>
  )
}
