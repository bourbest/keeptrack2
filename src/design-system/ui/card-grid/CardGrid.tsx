import { Box, styled, type Breakpoint, type CSSObject, type Theme } from '@mui/material'
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { APPEAR_CLASS } from '../motion/Appear'
import { EDGED_HEADER_CLASS, surfaceGutter } from '../theme/surface'
import { schemePalette } from '../theme/vars'

const GAP = 2

const SUBGRID = '@supports (grid-template-rows: subgrid)'
const NO_SUBGRID = '@supports not (grid-template-rows: subgrid)'

const SPAN_CLASS = 'DsCardGridSpan-root'
const HEADER_CLASS = 'DsCardGridHeader-root'
const CONTENT_CLASS = 'DsCardGridContent-root'

/**
 * Column template: a count becomes equal fluid tracks, a string is a raw
 * `grid-template-columns` for the cases a count can't say — `minmax`, `auto-fit`, a
 * `calc` — and either can be given per breakpoint.
 */
export type CardGridColumns = number | string | Partial<Record<Breakpoint, number | string>>

const track = (columns: number | string): string =>
  typeof columns === 'number' ? `repeat(${columns}, minmax(0, 1fr))` : columns

/**
 * Sets `--CardGrid-template` to the whole resolved template rather than a column count,
 * so a breakpoint that switches between a count and a string leaves nothing of the other
 * form behind to resolve against.
 */
const templateVars = (theme: Theme, columns: CardGridColumns): CSSObject => {
  if (typeof columns !== 'object') return { '--CardGrid-template': track(columns) }
  // Emit in breakpoint order (xs→xl) so the min-width media queries cascade correctly;
  // an omitted breakpoint keeps the nearest smaller value.
  const styles: CSSObject = {}
  for (const bp of theme.breakpoints.keys) {
    const value = columns[bp]
    if (value == null) continue
    if (bp === 'xs') styles['--CardGrid-template'] = track(value)
    else styles[theme.breakpoints.up(bp)] = { '--CardGrid-template': track(value) }
  }
  return styles
}

// Where a card can sit — a direct cell, inside a `CardGrid.Span`, inside an `Appear`, or
// both — and, for each, the `CardActionArea` its two parts may be nested in. Strict child
// chains throughout: a card inside a card's content matches nothing, which is the whole
// of the nested-card defence. One descendant combinator anywhere below reopens it.
const CELLS = [
  '& > *',
  `& > .${SPAN_CLASS} > *`,
  `& > .${APPEAR_CLASS} > *`,
  `& > .${SPAN_CLASS} > .${APPEAR_CLASS} > *`,
]
const BAND_PARENTS = [...CELLS, ...CELLS.map((cell) => `${cell} > .MuiCardActionArea-root`)]

const at = (part: string): string => BAND_PARENTS.map((parent) => `${parent} > ${part}`).join(', ')

// Two bands, fixed: the header and everything under it. One band per direct child of a
// card is what subgrid allows — a subgridded axis has a fixed track count and no implicit
// rows, so two parts sharing a band overlap instead of stacking. `CardGrid.Content` is
// therefore the grouping element rather than something the grid could infer, and with it
// the placement is four static rules instead of a chain generated per part.
/**
 * A `box-shadow` as a `filter`. The loose card below paints nothing itself, so its shadow
 * has to trace what its parts paint rather than its own box — two box-shadows would seam
 * where they meet. Sound only because the design-system elevations carry no spread, which
 * `drop-shadow()` has no equivalent for; the split keeps the commas inside `rgba()`.
 */
const dropShadow = (shadow: string): string =>
  shadow
    .split(/,(?![^(]*\))/)
    .map((layer) => `drop-shadow(${layer.trim().replace(/^(\S+\s+\S+\s+\S+)\s+\S+\s+/, '$1 ')})`)
    .join(' ')

// The card whose content is marked `disableStretch`, at either depth.
const LOOSE = CELLS.map((cell) => `${cell}:has(> .${CONTENT_CLASS}[data-no-stretch])`)
const loose = (part = ''): string => LOOSE.map((cell) => `${cell}${part}`).join(', ')

const bandRules = (theme: Theme): CSSObject => ({
  // The cell owns one band pair. `rowGap: 0` overrides the grid's gutter for the tracks
  // it spans, so the two bands touch and the gap separates only rows of cards.
  '& > *': {
    display: 'grid',
    // Both bands, or the cell is a one-track subgrid and its two parts, having no
    // implicit row to fall into, are placed side by side instead of stacked.
    gridRow: 'span 2',
    gridTemplateRows: 'subgrid',
    rowGap: 0,
    minWidth: 0,
  },
  // A card one hop inside a `Span`, and a `CardActionArea` in either: the same
  // pass-through, covering both bands so the parts inside land on the shared ones.
  [BAND_PARENTS.slice(1).join(', ')]: {
    display: 'grid',
    gridRow: '1 / -1',
    gridTemplateRows: 'subgrid',
    rowGap: 0,
    minWidth: 0,
  },

  // The header fills band 1 — grid items stretch by default — so band 1's bottom edge is
  // one shared line across the row, and whatever the card paints there lands on it: a
  // `borderBottom` on the header, a `borderTop` on the content, a `Divider` between them.
  // The grid guarantees the boundary, never the line; a card that paints nothing simply
  // shows nothing there.
  [at(`.${HEADER_CLASS}`)]: { gridRow: 1, minWidth: 0 },
  [at(`.${CONTENT_CLASS}`)]: { gridRow: 2, minWidth: 0 },
  // A card with no header takes both bands, so it carries no blank strip where a header
  // would have been.
  [at(`.${CONTENT_CLASS}:only-child`)]: { gridRow: '1 / -1' },

  // `CardGrid.Content` groups several parts in a wrapper, which severs the theme's
  // `.MuiCardHeader-root + .MuiCardContent-root` adjacency and with it the zeroed top
  // padding that makes a header's own bottom padding the whole gap. Restate it across the
  // wrapper. The one-part case marks the element in place and never gets here — hence no
  // positional pseudo, which Emotion warns is unsafe to server-render and docgen does.
  // Edged either as the marked element or inside it — a header wrapped by its card.
  [at(
    `.${HEADER_CLASS}:not(.${EDGED_HEADER_CLASS}):not(:has(.${EDGED_HEADER_CLASS})) + .${CONTENT_CLASS} > .MuiCardContent-root`,
  )]: { paddingTop: 0 },
  // A `Divider` opening the content is the same edge drawn from the other side. Equal
  // specificity to the rule above, so it has to stay below it.
  [at(`.${HEADER_CLASS} + .${CONTENT_CLASS} > .MuiDivider-root + .MuiCardContent-root`)]: {
    paddingTop: surfaceGutter(theme),
  },

  // `CardGrid.Content`'s `disableStretch`. The card's box still spans both bands, so its
  // header still fills band 1 and stays aligned — what changes is that the box paints
  // nothing and the surface moves onto the two parts, with the content stopping at its
  // own height. The card therefore *ends* at its content while the row keeps its shared
  // header band. Sizing the card itself to its content is not available: a subgrid is
  // always stretched in the subgridded axis, so the measured band and the full-row height
  // are one fact.
  [loose()]: {
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    boxShadow: 'none',
    filter: dropShadow(theme.shadows[2]),
  },
  // The paper fill is a variable so a header that brings its own — `OverlineCardHeader`'s
  // filled band — sets it instead of losing to this rule's higher specificity.
  [loose(` > .${HEADER_CLASS}`)]: {
    backgroundColor: `var(--CardGrid-header-background, ${schemePalette(theme).background.paper})`,
    border: `1px solid ${schemePalette(theme).divider}`,
    borderBottom: 'none',
    borderRadius: `${theme.shape.borderRadius}px ${theme.shape.borderRadius}px 0 0`,
  },
  [loose(` > .${CONTENT_CLASS}`)]: {
    alignSelf: 'start',
    backgroundColor: schemePalette(theme).background.paper,
    border: `1px solid ${schemePalette(theme).divider}`,
    borderTop: 'none',
    borderRadius: `0 0 ${theme.shape.borderRadius}px ${theme.shape.borderRadius}px`,
  },
  // With no header there is no seam to leave open, so the content is the whole surface.
  [loose(` > .${CONTENT_CLASS}:only-child`)]: {
    borderTop: `1px solid ${schemePalette(theme).divider}`,
    borderRadius: `${theme.shape.borderRadius}px`,
  },
})

export interface CardGridProps {
  /**
   * Column template, fixed or per-breakpoint. A number is that many equal fluid tracks;
   * a string is a raw `grid-template-columns`, for `minmax` / `auto-fit` / `calc`.
   * REQUIRED — no default: how many cards sit beside each other is a per-screen decision.
   *
   * `auto-fit` and a `Span` do not mix well — a two-column span in a grid that has
   * resolved to one track overflows it. Prefer breakpoints where cells span.
   */
  columns: CardGridColumns
  /**
   * Gap between cards, both axes, as a theme spacing multiple.
   * @default 2
   */
  gap?: number
  /**
   * The cards. Each one declares its two parts with `CardGrid.Header` and
   * `CardGrid.Content`; the design system's own cards already do.
   */
  children: ReactNode
}

/**
 * A responsive grid of cards whose headers align across each visual row via CSS grid
 * subgrid, so the edge under every header in a row sits on one line. Cards stretch to
 * the full height of their row.
 *
 * A card declares two parts — `CardGrid.Header` and `CardGrid.Content` — and the grid
 * places those and nothing else. `FieldsetCard`, `SummaryCard` and `StatCard` already
 * emit them, so they align by being children; a hand-built `Card` marks its own.
 *
 * It aligns header *bands* and paints nothing: the card draws its own rule, as a
 * `borderBottom` on the header, a `borderTop` on the content, or a `Divider` between
 * them. A row that mixes cards that draw with cards that don't still aligns, but only
 * the ones that draw will look it.
 *
 * @example
 * ```tsx
 * <CardGrid columns={{ xs: 1, md: 2, xl: 3 }}>
 *   <FieldsetCard title={t('applicant.identity')}>…</FieldsetCard>
 *   <Card>
 *     <CardGrid.Header>
 *       <CardHeader title={t('applicant.documents')} />
 *     </CardGrid.Header>
 *     <CardGrid.Content>
 *       <Table>…</Table>
 *       <CardActions>…</CardActions>
 *     </CardGrid.Content>
 *   </Card>
 * </CardGrid>
 * ```
 */
const CardGridRoot = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'columns' && prop !== 'gap',
})<CardGridProps>(({ theme, columns, gap = GAP }) => ({
  display: 'grid',
  gridTemplateColumns: 'var(--CardGrid-template, repeat(1, minmax(0, 1fr)))',
  gap: theme.spacing(gap),
  ...templateVars(theme, columns),
  // No `alignItems`, deliberately: cards fill their row, which is what lets a header fill
  // band 1 and put its bottom edge on the shared line. `start` here silently turns the
  // alignment off, and the alignment is the component.
  [SUBGRID]: bandRules(theme),
}))

export interface CardGridSpanProps {
  /**
   * Columns to occupy; `'full'` takes the whole row.
   * @default 1
   */
  span?: number | 'full'
  /**
   * Rows to occupy, for a card taller than the ones beside it. Its header aligns with
   * the row it starts in. Auto-placement fills the holes a tall cell leaves, so order
   * the children deliberately when using it.
   * @default 1
   */
  rows?: number
  /** The single `Card` this cell holds. Non-card content goes outside the grid. */
  children: ReactElement
}

const CardGridSpanRoot = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'span' && prop !== 'rows',
})<CardGridSpanProps>(({ span = 1, rows = 1 }) => ({
  gridColumn: span === 'full' ? '1 / -1' : `span ${span}`,
  // A cell spans whole band pairs or everything below it goes out of phase: the grid
  // auto-places into the first free area, and that only stays on a pair boundary while
  // every span is even. Doubled `&&` so this outranks the grid's own `& > *` rule, which
  // matches the wrapper at the same specificity and would otherwise win on source order.
  [SUBGRID]: { '&&': { gridRow: `span ${2 * rows}` } },
  [NO_SUBGRID]: { '&&': { gridRow: `span ${rows}` } },
}))

/**
 * Adds `className` to a single element child in place, so a card that already renders
 * the right element keeps its DOM — which matters because the theme keys a card's
 * internal spacing off `CardHeader + CardContent` being siblings, and a wrapper would
 * sever that. Several children need a real element to group them, and only that case
 * gets one.
 */
const mark = (className: string, children: ReactNode, attrs?: Record<string, unknown>): ReactElement => {
  if (!isValidElement<{ className?: string }>(children))
    return (
      <div className={className} {...attrs}>
        {children}
      </div>
    )
  const existing = children.props.className
  return cloneElement(children, { className: existing ? `${existing} ${className}` : className, ...attrs })
}

export interface CardGridPartProps {
  children: ReactNode
}

export interface CardGridContentProps extends CardGridPartProps {
  /**
   * Stop the content filling its band, so the card ends at its own content instead of at
   * the bottom of the row. **The header is unaffected** — it keeps band 1 and stays
   * aligned with the rest of the row, which is not negotiable.
   *
   * The card's box still spans the row; it simply stops painting, and the surface moves
   * onto the header and the content. A card whose header brings its own fill has to
   * publish it as `--CardGrid-header-background` to survive that, which
   * `OverlineCardHeader` does.
   */
  disableStretch?: boolean
}

/**
 * A card's header, as `CardGrid` sees it: the part that shares a band with every other
 * header in its row. Usually wraps a `CardHeader`, but the grid places whatever is here
 * and reads nothing about it.
 */
const CardGridHeader = ({ children }: CardGridPartProps): ReactElement => mark(HEADER_CLASS, children)

/**
 * Everything under a card's header, as one band — a `CardContent`, or a `Table` and a
 * `CardActions` beside it. It is the grouping element because subgrid has no way to do
 * the grouping: two parts placed on one band overlap rather than stack.
 */
const CardGridContent = ({ children, disableStretch }: CardGridContentProps): ReactElement =>
  mark(CONTENT_CLASS, children, disableStretch ? { 'data-no-stretch': true } : undefined)

const CardGridBase = ({ columns, gap, children }: CardGridProps): ReactElement => (
  <CardGridRoot columns={columns} gap={gap}>
    {children}
  </CardGridRoot>
)

const CardGridSpanCell = ({ span, rows, children }: CardGridSpanProps): ReactElement => (
  <CardGridSpanRoot className={SPAN_CLASS} span={span} rows={rows}>
    {children}
  </CardGridSpanRoot>
)

/** `CardGrid` + its compound `Span`, `Header` and `Content`. */
export const CardGrid: typeof CardGridBase & {
  Span: typeof CardGridSpanCell
  Header: typeof CardGridHeader
  Content: typeof CardGridContent
} = Object.assign(CardGridBase, {
  Span: CardGridSpanCell,
  Header: CardGridHeader,
  Content: CardGridContent,
})
