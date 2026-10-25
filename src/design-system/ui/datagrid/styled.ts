import { TableCell, TableRow, styled, type CSSObject, type TableCellProps, type TableRowProps, type Theme } from '@mui/material'
import type { FC, HTMLAttributes } from 'react'
import { CONTROL_HEIGHTS, controlBlockOverhang } from '../theme/controlSizes'
import { schemePalette, tableHeadBand } from '../theme/vars'
import type { Align, RowPalette } from './types'
import { DENSE_ROW_HEIGHT, ROW_HEIGHT } from './useGridColumns'

/** CSS variable each row sets for its current background (resting / hover /
 *  palette-tinted). Pinned cells read it so they stay opaque and composite with
 *  the row state while the body scrolls under them. */
export const ROW_BG_VAR = '--if-datagrid-row-bg'

/**
 * CSS variable each row sets for the translucent selection overlay drawn *over*
 * that background. It needs its own variable because the overlay is painted on
 * the row while a pinned cell sits on top of it — without republishing it, a
 * selected row would read as selected everywhere except in its frozen column.
 */
export const ROW_OVERLAY_VAR = '--if-datagrid-row-overlay'

/**
 * A row the grid won't select reads greyed: plain cell text and every typography
 * role under it. Chips, stepper dots and action icons keep their colors, and the
 * actions stay usable — only the row's own data recedes.
 */
export const unselectableText = (theme: Theme): CSSObject => {
  const disabled = schemePalette(theme).text.disabled
  return { color: disabled, '& .MuiTypography-root': { color: disabled } }
}

/** Height of one boundary stripe. Layers band downward from the row's top edge. */
const STRIPE = 2

/** Width of the left accent bar marking a selected row. */
const SELECTED_BAR = 3

/**
 * Boundary stripes as inset box-shadow layers. Each layer paints from the top
 * edge down to its own offset, and earlier layers paint over later ones, so
 * listing cumulative offsets in channel order leaves every channel visible in
 * its own band.
 *
 * A `border-top` cannot do this: a border is one value per edge, so a second
 * rule can only replace the first and the cascade silently picks a winner. It
 * would also add height and force padding compensation, where an inset shadow
 * paints inside the existing box and leaves a boundary row exactly as tall as
 * its neighbours.
 */
const stripeLayers = (boundaries: string | undefined, palette: ReturnType<typeof schemePalette>): string[] =>
  boundaries
    ? boundaries
        .split('|')
        .map((key, i) => `inset 0 ${(i + 1) * STRIPE}px 0 0 ${palette[key as RowPalette].main}`)
    : []

interface BodyCellProps {
  cellAlign?: Align
  ellipsis?: boolean
  adjusted?: boolean
  pinned?: boolean
  pinSide?: 'left' | 'right'
  pinOffset?: number
  /** True for the action cell — reduced right padding + flex layout. */
  actionCell?: boolean
  /** Tightened spacing. */
  dense?: boolean
  /**
   * A grouped child's first cell steps in under the group label: past the chevron, or
   * past the group checkbox and chevron when the header row leads with both.
   */
  indent?: GroupIndent
}

export type GroupIndent = 'toggle' | 'check'

// The group header's lead cell lays out [checkbox] [chevron] label with a 0.5 gap
// between; a child's text starts where the label does, so the indent is the sum.
const GROUP_GAP = 0.5
const groupIndent = (theme: Theme, indent: GroupIndent, dense?: boolean): CSSObject => {
  const base = theme.spacing(dense ? 1 : 2)
  const gap = theme.spacing(GROUP_GAP)
  const width = (check: number, toggle: number) =>
    indent === 'check'
      ? `calc(${base} + ${check}px + ${gap} + ${toggle}px + ${gap})`
      : `calc(${base} + ${toggle}px + ${gap})`
  const { medium, small } = CONTROL_HEIGHTS
  return {
    paddingLeft: width(medium.touch, small.touch),
    [theme.breakpoints.up('lg')]: { paddingLeft: width(medium.desktop, small.desktop) },
  }
}

/** One line, cut with an ellipsis; `minWidth: 0` lets a flex item shrink below its text. */
export const TRUNCATE = {
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
} as const satisfies CSSObject

const FORWARDED = new Set([
  'indent',
  'cellAlign',
  'ellipsis',
  'adjusted',
  'pinned',
  'pinSide',
  'pinOffset',
  'actionCell',
  'dense',
])

/**
 * One `styled(TableCell)` covering every body-cell variant (alignment,
 * ellipsis, content-sizing, pinning, action layout, density). `styled` emits a
 * class per variant once, instead of regenerating an `sx` class string per cell
 * — the dominant cost at thousands of cells.
 */
export const BodyCell: FC<TableCellProps & BodyCellProps> = styled(TableCell, {
  shouldForwardProp: (prop) => !FORWARDED.has(prop as string),
})<BodyCellProps>(({ theme, cellAlign, ellipsis, adjusted, pinned, pinSide, pinOffset, actionCell, dense, indent }) => ({
  textAlign: cellAlign,
  // Density is horizontal padding, not font size: the type scale is
  // named-semantic and shared, and shrinking cell text to gain width would put
  // the grid out of step with every other surface.
  ...(dense && { padding: theme.spacing(0.75, 1) }),
  // After the dense shorthand, which would otherwise reset the left padding.
  ...(indent && groupIndent(theme, indent, dense)),
  ...(adjusted && {
    width: '1%',
    whiteSpace: 'nowrap',
  }),
  ...(ellipsis && {
    maxWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  ...(actionCell && {
    paddingRight: theme.spacing(dense ? 0.5 : 1),
  }),
  ...(pinned && {
    position: 'sticky',
    [pinSide ?? 'left']: pinOffset ?? 0,
    zIndex: 2,
    // Inherit the row's current background AND its selection overlay so the
    // sticky cell stays opaque and tracks hover / selected / palette state.
    backgroundColor: `var(${ROW_BG_VAR}, ${schemePalette(theme).background.paper})`,
    backgroundImage: `var(${ROW_OVERLAY_VAR}, none)`,
  }),
}))

interface HeaderCellProps {
  cellAlign?: Align
  isAction?: boolean
  pinned?: boolean
  pinSide?: 'left' | 'right'
  pinOffset?: number
  colWidth?: number | string
  colMinWidth?: number | string
  /** Tightened spacing. */
  dense?: boolean
}

const HEADER_PROPS = new Set([
  'cellAlign',
  'isAction',
  'pinned',
  'pinSide',
  'pinOffset',
  'colWidth',
  'colMinWidth',
  'dense',
])

/**
 * Header cell — alignment, per-column width, and the pinned positioning (with the
 * opaque background + z-index needed when stuck), all as a `styled` variant
 * instead of a per-cell `sx` builder.
 *
 * Following the page is not the cell's job: a sticky grid moves its whole
 * `<thead>` (see `usePageStickyHeader`), so a cell only ever sticks sideways, when
 * pinned, and outranks its unpinned neighbours so it stays opaque where they cross.
 */
export const HeaderCell: FC<TableCellProps & HeaderCellProps> = styled(TableCell, {
  shouldForwardProp: (prop) => !HEADER_PROPS.has(prop as string),
})<HeaderCellProps>(({ theme, cellAlign, isAction, pinned, pinSide, pinOffset, colWidth, colMinWidth, dense }) => ({
  width: colWidth,
  minWidth: colMinWidth,
  textAlign: isAction ? 'right' : cellAlign,
  ...(dense && { padding: theme.spacing(0.75, 1) }),
  ...(pinned && {
    position: 'sticky',
    [pinSide ?? 'left']: pinOffset ?? 0,
    backgroundColor: tableHeadBand(theme).bg,
    zIndex: 1,
  }),
}))

interface RowRootProps {
  rowPalette?: RowPalette
  /** `'|'`-joined stripe palette keys, in top-to-bottom stacking order. */
  boundaries?: string
  selected?: boolean
  clickable?: boolean
  /** Suppress hover while the body is skeleton. */
  loading?: boolean
  /** Tightened spacing. */
  dense?: boolean
  /** The grid is selectable and this row is not. */
  unselectableRow?: boolean
}

const ROW_PROPS = new Set(['rowPalette', 'boundaries', 'selected', 'clickable', 'loading', 'dense', 'unselectableRow'])

/**
 * Body row. Drives its background through two CSS variables so the (sticky)
 * pinned cells composite with the same resting / hover / selected / palette
 * state without any per-row React hover tracking. Every state is applied via
 * props (→ stable class per variant), not `sx`.
 */
export const DataGridRowRoot: FC<TableRowProps & RowRootProps> = styled(TableRow, {
  shouldForwardProp: (prop) => !ROW_PROPS.has(prop as string),
})<RowRootProps>(({ theme, rowPalette, boundaries, selected, clickable, loading, dense, unselectableRow }) => {
  const palette = schemePalette(theme)

  // Row tints come straight from the palette's soft `background` / `backgroundHover`
  // tokens (the same ones the chips and banners use), not from per-row color math —
  // so a palette-tinted row stays in the design system's uniform color family.
  // Selection layers *over* the tint rather than replacing it, so a tinted row
  // still visibly changes when selected.
  const resting = rowPalette ? palette[rowPalette].background : palette.background.paper
  const hover = rowPalette ? palette[rowPalette].backgroundHover : palette.action.hover

  const stripes = stripeLayers(boundaries, palette)

  return {
    // `height` on a table row acts as a minimum — short rows pin to the row
    // height (so they line up with filler rows), tall ones grow without clipping.
    height: dense ? DENSE_ROW_HEIGHT : ROW_HEIGHT,
    [ROW_BG_VAR]: resting,
    backgroundColor: `var(${ROW_BG_VAR})`,
    cursor: clickable ? 'pointer' : 'default',
    // Otherwise a shift-click also paints a text selection across the range.
    ...(clickable && { userSelect: 'none' }),
    // `action.selected` is translucent, so it composites over the tint. A
    // gradient rather than a second background-color is what lets two theme
    // tokens stack without any alpha math.
    [ROW_OVERLAY_VAR]: selected
      ? `linear-gradient(${palette.action.selected}, ${palette.action.selected})`
      : 'none',
    backgroundImage: `var(${ROW_OVERLAY_VAR})`,
    ...(stripes.length > 0 && {
      // Per cell, not on the `<tr>`: `border-collapse` drops row-level decoration.
      '& > .MuiTableCell-root': { boxShadow: stripes.join(', ') },
    }),
    // Selected rows get a primary left accent bar (the selection affordance now
    // that there's no checkbox) — an inset shadow on the leading cell, so it
    // adds no layout width and rides the sticky first column. `box-shadow` is a
    // single property, so the bar and any stripes must be composed into one
    // layer list; assigning it separately would silently drop the stripes.
    ...(selected && {
      '& > .MuiTableCell-root:first-of-type': {
        boxShadow: [...stripes, `inset ${SELECTED_BAR}px 0 0 0 ${palette.primary.main}`].join(', '),
      },
    }),
    ...(unselectableRow && { '& > .MuiTableCell-root': unselectableText(theme) }),
    ...(!loading && {
      '&:hover': {
        // Updating the variable re-resolves both the row and its pinned cells.
        [ROW_BG_VAR]: hover,
      },
    }),
  }
})

/** Width of the grid's visible scroll area, published on the scroller for the detail region. */
export const DETAIL_WIDTH_VAR = '--if-datagrid-detail-width'

/**
 * Leading cell holding a row's detail toggle or selection checkbox — sized to the control. The button
 * overhangs into the cell's block padding, so the chevron never lifts a row past
 * its density's row height.
 */
export const ToggleCell: FC<TableCellProps & { dense?: boolean }> = styled(TableCell, {
  shouldForwardProp: (prop) => prop !== 'dense',
})<{ dense?: boolean }>(({ theme, dense }) => {
  const padding = theme.spacing(dense ? 0.75 : 1.5)
  const rowHeight = dense ? DENSE_ROW_HEIGHT : ROW_HEIGHT
  return {
    width: '1%',
    paddingBlock: padding,
    paddingRight: 0,
    paddingLeft: theme.spacing(dense ? 0.5 : 1),
    '& .MuiIconButton-root': {
      verticalAlign: 'middle',
      // The row height includes the cell's 1px bottom hairline.
      ...controlBlockOverhang(theme, 'small', `calc(${rowHeight}px - 2 * ${padding} - 1px)`),
    },
    '& .MuiCheckbox-root': {
      verticalAlign: 'middle',
      ...controlBlockOverhang(theme, 'medium', `calc(${rowHeight}px - 2 * ${padding} - 1px)`),
    },
  }
})

/**
 * The cell spanning a detail row. Opaque `background.sunken` — the recess
 * `CollapsibleListItem` opens onto — which also covers the row hover the theme
 * paints on every body `<tr>`. A selected row's accent bar carries down it, so
 * the row and its detail read as one selected unit.
 */
export const DetailCell: FC<TableCellProps & { selected?: boolean }> = styled(TableCell, {
  shouldForwardProp: (prop) => prop !== 'selected',
})<{ selected?: boolean }>(({ theme, selected }) => {
  const palette = schemePalette(theme)
  return {
    padding: 0,
    backgroundColor: palette.background.sunken,
    ...(selected && { boxShadow: `inset ${SELECTED_BAR}px 0 0 0 ${palette.primary.main}` }),
  }
})

/** Detail content's inset, shared by the table row and the card. */
export const DetailBody: FC<HTMLAttributes<HTMLDivElement>> = styled('div')(({ theme }) => ({
  padding: theme.spacing(2),
}))

/** Flex wrapper inside an action cell: right-aligned row of controls. */
export const ActionCellInner: FC<HTMLAttributes<HTMLDivElement>> = styled('div')({
  display: 'flex',
  justifyContent: 'flex-end',
  alignItems: 'center',
  gap: 4,
})

/** Flex wrapper that places a `<Help>` icon next to cell content. */
export const CellContentRow: FC<HTMLAttributes<HTMLSpanElement> & { cellAlign?: Align }> = styled('span', {
  shouldForwardProp: (prop) => prop !== 'cellAlign',
})<{ cellAlign?: Align }>(({ cellAlign }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  // On right-aligned cells the help icon sits before the value.
  flexDirection: cellAlign === 'right' ? 'row-reverse' : 'row',
  maxWidth: '100%',
}))
