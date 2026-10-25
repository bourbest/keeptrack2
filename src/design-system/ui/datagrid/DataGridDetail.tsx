import { Checkbox, Collapse, IconButton, TableRow, styled } from '@mui/material'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { MouseEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import { schemePalette } from '../theme/vars'
import { DETAIL_WIDTH_VAR, DetailBody, DetailCell } from './styled'
import type { RowId } from './types'

export const toggleIdOf = (regionId: string): string => `${regionId}-toggle`

// Clicks inside a row's detail belong to the detail, never to the row's selection.
const stop = (event: MouseEvent) => event.stopPropagation()

interface DetailToggleProps {
  expanded: boolean
  regionId: string
  /** 1-based position on the current page, for the accessible name. */
  rowIndex: number
  onToggle: () => void
}

export const DetailToggle = ({ expanded, regionId, rowIndex, onToggle }: DetailToggleProps) => {
  const { t } = useTranslation('global')
  return (
    <IconButton
      size="small"
      id={toggleIdOf(regionId)}
      aria-expanded={expanded}
      aria-controls={expanded ? regionId : undefined}
      aria-label={t('dataGrid.rowDetail', { rowIndex })}
      onClick={(event) => {
        stop(event)
        onToggle()
      }}
    >
      <Icon icon={expanded ? ChevronUp : ChevronDown} size="sm" />
    </IconButton>
  )
}

interface SelectCheckboxProps {
  checked: boolean
  disabled: boolean
  rowIndex: number
  /** `extend` is the shift modifier, as on a row click. */
  onToggle: (extend: boolean) => void
}

/** A grid with detail gives the row click to the detail, so selection moves onto this. */
export const SelectCheckbox = ({ checked, disabled, rowIndex, onToggle }: SelectCheckboxProps) => {
  const { t } = useTranslation('global')
  return (
    <Checkbox
      checked={checked}
      disabled={disabled}
      slotProps={{ input: { 'aria-label': t('dataGrid.selectRow', { rowIndex }) } }}
      onClick={(event) => {
        stop(event)
        onToggle(event.shiftKey)
      }}
    />
  )
}

// Sticky and exactly as wide as the scroll area, so a table wider than its
// container scrolls under the detail instead of carrying it off screen. On the
// `Collapse` itself: it is a scroll container for as long as it animates, which
// would pin anything sticky inside it to itself.
const TableRegion = styled(Collapse)({
  position: 'sticky',
  left: 0,
  width: `var(${DETAIL_WIDTH_VAR}, 100%)`,
})

interface DetailRegionProps {
  rowId: RowId
  regionId: string
  open: boolean
  /** Fired once the close animation ends, so the grid can drop the region. */
  onExited: (id: RowId) => void
  children: ReactNode
}

interface DataGridDetailRowProps extends DetailRegionProps {
  colSpan: number
  selected: boolean
}

export const DataGridDetailRow = ({
  rowId,
  regionId,
  open,
  onExited,
  colSpan,
  selected,
  children,
}: DataGridDetailRowProps) => (
  <TableRow onClick={stop}>
    <DetailCell colSpan={colSpan} selected={selected}>
      <TableRegion
        in={open}
        appear
        onExited={() => onExited(rowId)}
        id={regionId}
        role="region"
        aria-labelledby={toggleIdOf(regionId)}
      >
        <DetailBody>{children}</DetailBody>
      </TableRegion>
    </DetailCell>
  </TableRow>
)

const CardRegion = styled(DetailBody)(({ theme }) => ({
  backgroundColor: schemePalette(theme).background.sunken,
  borderTop: `1px solid ${schemePalette(theme).divider}`,
}))

/** The card-mode region: full-bleed under the card's content. */
export const DataGridCardDetail = ({ rowId, regionId, open, onExited, children }: DetailRegionProps) => (
  <Collapse
    in={open}
    appear
    onExited={() => onExited(rowId)}
    onClick={stop}
    id={regionId}
    role="region"
    aria-labelledby={toggleIdOf(regionId)}
  >
    <CardRegion>{children}</CardRegion>
  </Collapse>
)
