import { Box, Chip, Stack, styled, Tooltip } from '@mui/material'
import { ExternalLink } from 'lucide-react'
import type { MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import TooltipIconButton from '../components/TooltipIconButton'
import { useEnumLabel } from '../enum/useEnumLabel'
import { CHIP_HEIGHT, controlBlockOverhang } from '../theme/controlSizes'
import { StrongValue } from '../typography'
import { ActionsCell } from './cells/ActionsCell'
import { CellContent, CellTooltip, formatCellValue } from './cells/CellContent'
import { isEmptyValue, resolveValue } from './cells/cellHelpers'
import type { CardLayout } from './cardLayout'
import { DetailToggle, SelectCheckbox } from './DataGridDetail'
import type { ColumnDef, ColumnDefByType } from './types'
import type { ResolvedColumn } from './useGridColumns'

const stop = (event: MouseEvent) => event.stopPropagation()

// Row 1 is one line of content tall — a chip, the tallest thing on it that isn't a
// control. Checkbox and icon buttons keep their full hit-box but overhang that line
// instead of growing it, the way the table seats its toggles in a row.
const LINE = `${CHIP_HEIGHT}px`
const slot = { display: 'flex', alignItems: 'center' } as const

// Top-aligned rather than centred: when the chip unit wraps under the reference, the
// controls and actions stay level with the first line.
const Row1 = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'flex-start',
  gap: theme.spacing(1),
  minWidth: 0,
  '& > *': { flexShrink: 0 },
  '& > [data-card-row="control"]': slot,
  '& .MuiCheckbox-root': controlBlockOverhang(theme, 'medium', LINE),
  '& .MuiIconButton-root': controlBlockOverhang(theme, 'small', LINE),
}))

// The reference and the chip unit flow here; when the unit doesn't fit beside the
// reference it wraps under it whole — the controls and actions stay on line one.
const Lead = styled('div')(({ theme }) => ({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  columnGap: theme.spacing(1),
  flex: 1,
  minWidth: 0,
  '&&': { flexShrink: 1 },
  '& > *': slot,
}))

const ChipUnit = styled('div')(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: theme.spacing(0.5),
  maxWidth: '100%',
  minWidth: 0,
}))

const ActionsZone = styled('div')(({ theme }) => ({ ...slot, gap: theme.spacing(0.5) }))

const TitleBlock = styled('div')({
  minWidth: 0,
  overflowWrap: 'anywhere',
  // `titleSubtitle`'s subtitle stays one line; the title above it wraps.
  '& .MuiTypography-caption': { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  // Beside the actions the title's first line is the row's line; a wrapped title grows down.
  '[data-card-row="lead"] > &': { display: 'block', alignSelf: 'flex-start' },
})

// `EnumStepper` sizes its root to its content; on a card it spans the width so its
// count sits on the right edge, under the actions.
const StepperRow = styled('div')({ '& > .MuiStack-root': { width: '100%' } })

interface ReferenceTextProps<TRow> {
  row: TRow
  column: ColumnDef<TRow>
}

/** A card's reference is always plain text (its href is lifted to the link button), so the role renders it directly. */
const ReferenceText = <TRow,>({ row, column }: ReferenceTextProps<TRow>) => {
  const value = resolveValue(row, column)
  if (column.renderCell) return <CellContent row={row} column={column} align="left" />
  if (isEmptyValue(value)) return <>{column.emptyPlaceholder ?? null}</>
  return (
    <CellTooltip row={row} column={column} align="left">
      <StrongValue>{formatCellValue(value, row, column) ?? String(value)}</StrongValue>
    </CellTooltip>
  )
}

interface ChipOverflowProps<TRow> {
  row: TRow
  chips: ResolvedColumn<TRow>[]
}

/** The first chip, then `+N` whose tooltip lists the other chips' labels as text. */
const ChipOverflow = <TRow,>({ row, chips }: ChipOverflowProps<TRow>) => {
  const { t } = useTranslation('global')
  const enumLabel = useEnumLabel()
  const [first, ...rest] = chips
  const labels = rest
    .map(({ column }) => enumLabel((column as ColumnDefByType<TRow>['enumChip']).set, String(resolveValue(row, column))))
    .join(', ')
  return (
    <ChipUnit>
      <CellContent row={row} column={first.column} align="left" />
      {rest.length > 0 && (
        // A tap opens it on touch, with no long-press wait.
        <Tooltip title={labels} enterTouchDelay={0}>
          <Chip
            size="small"
            label={`+${rest.length}`}
            onClick={stop}
            aria-label={t('dataGrid.moreChips', { count: rest.length, labels })}
          />
        </Tooltip>
      )}
    </ChipUnit>
  )
}

interface ReferenceLinkButtonProps<TRow> {
  row: TRow
  layout: CardLayout<TRow>
}

/** The linked reference's destination, as a tap-sized button. Same icon for either target. */
const ReferenceLinkButton = <TRow,>({ row, layout }: ReferenceLinkButtonProps<TRow>) => {
  const { t } = useTranslation('global')
  const { reference, referenceLink } = layout
  if (!referenceLink) return null
  if (!reference || !hasValue(row, reference.column)) return null
  const value = resolveValue(row, reference.column)
  const named = formatCellValue(value, row, reference.column) ?? value
  const text = typeof named === 'string' || typeof named === 'number' ? String(named) : String(value)
  const label = t('dataGrid.openReference', { reference: text })
  return (
    <TooltipIconButton
      title={label}
      aria-label={label}
      size="small"
      href={referenceLink.href(row)}
      target={referenceLink.target}
      rel={referenceLink.target === '_blank' ? 'noopener noreferrer' : undefined}
      onClick={stop}
    >
      <Icon icon={ExternalLink} />
    </TooltipIconButton>
  )
}

export interface DataGridCardHeaderProps<TRow> {
  row: TRow
  layout: CardLayout<TRow>
  rowIndex: number
  selectable: boolean
  isSelected: boolean
  rowSelectable: boolean
  selectionColumn: boolean
  actionsCollapsed: boolean
  detailRegionId?: string
  detailExpanded: boolean
  onToggleRow: (row: TRow, extend: boolean) => void
  onToggleDetail: (row: TRow) => void
}

/** One emptiness rule for every header slot: a value that is empty and has nothing to stand in for it is absent on this row. */
const hasValue = <TRow,>(row: TRow, column: ColumnDef<TRow>) =>
  !isEmptyValue(resolveValue(row, column)) || column.renderCell !== undefined || column.emptyPlaceholder != null

const presentOf = <TRow,>(row: TRow, slot: ResolvedColumn<TRow> | undefined) =>
  slot && hasValue(row, slot.column) ? slot : undefined

const chipsWithValueOf = <TRow,>(row: TRow, chips: ResolvedColumn<TRow>[]) =>
  chips.filter((c) => !isEmptyValue(resolveValue(row, c.column)))

/** Whether the header renders anything for this row — the card's divider keys off the same answer. */
export const hasCardHeader = <TRow,>(row: TRow, layout: CardLayout<TRow>, hasControls: boolean): boolean =>
  hasControls ||
  presentOf(row, layout.reference) !== undefined ||
  presentOf(row, layout.title) !== undefined ||
  presentOf(row, layout.stepper) !== undefined ||
  layout.actions !== undefined ||
  chipsWithValueOf(row, layout.chips).length > 0

/**
 * Row 1 (checkbox · chevron · reference + chip unit · actions), the title block and
 * the stepper row — each rendered only when it has something in it.
 */
export const DataGridCardHeader = <TRow,>({
  row,
  layout,
  rowIndex,
  selectable,
  isSelected,
  rowSelectable,
  selectionColumn,
  actionsCollapsed,
  detailRegionId,
  detailExpanded,
  onToggleRow,
  onToggleDetail,
}: DataGridCardHeaderProps<TRow>) => {
  const { actions, chips } = layout
  const reference = presentOf(row, layout.reference)
  const title = presentOf(row, layout.title)
  const stepper = presentOf(row, layout.stepper)
  const hasDetail = detailRegionId !== undefined
  const chipsWithValue = chipsWithValueOf(row, chips)

  const hasControls = selectionColumn || hasDetail
  const hasLead = reference !== undefined || chipsWithValue.length > 0
  const hasActions = actions !== undefined || (layout.referenceLink !== undefined && reference !== undefined)
  // With nothing at the start of row 1 but actions at its end, the title takes the
  // gap rather than leaving a row that is all blank space; any control keeps it below.
  const titleInRow1 = title !== undefined && !hasControls && !hasLead && hasActions
  const hasRow1 = hasControls || hasLead || hasActions

  if (!hasCardHeader(row, layout, hasControls)) return null

  const titleBlock = title && (
    <TitleBlock>
      <CellContent row={row} column={title.column} align="left" />
    </TitleBlock>
  )

  return (
    <Stack spacing={1.5}>
      {(hasRow1 || title) && (
        // Tight under row 1: the reference and the title read as one identity.
        <Stack spacing={0.5}>
          {hasRow1 && (
            <Row1>
              {selectionColumn && (
                <Box data-card-row="control">
                  <SelectCheckbox
                    checked={isSelected}
                    disabled={!rowSelectable}
                    rowIndex={rowIndex}
                    onToggle={(extend) => onToggleRow(row, extend)}
                  />
                </Box>
              )}
              {hasDetail && (
                <Box data-card-row="control">
                  <DetailToggle
                    expanded={detailExpanded}
                    regionId={detailRegionId}
                    rowIndex={rowIndex}
                    onToggle={() => onToggleDetail(row)}
                  />
                </Box>
              )}
              <Lead data-card-row="lead">
                {titleInRow1 ? (
                  titleBlock
                ) : (
                  <>
                    {reference && <ReferenceText row={row} column={reference.column} />}
                    {chipsWithValue.length > 0 && <ChipOverflow row={row} chips={chipsWithValue} />}
                  </>
                )}
              </Lead>
              {hasActions && (
                <ActionsZone data-card-row="actions">
                  <ReferenceLinkButton row={row} layout={layout} />
                  {actions && (
                    <ActionsCell
                      row={row}
                      column={actions.column as ColumnDefByType<TRow>['action']}
                      collapsed={actionsCollapsed}
                      selectable={selectable}
                    />
                  )}
                </ActionsZone>
              )}
            </Row1>
          )}
          {title && !titleInRow1 && titleBlock}
        </Stack>
      )}
      {stepper && (
        <StepperRow>
          <CellContent row={row} column={stepper.column} align="left" />
        </StepperRow>
      )}
    </Stack>
  )
}
