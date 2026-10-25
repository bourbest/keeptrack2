import { Box, styled, type Breakpoint, type CSSObject, type Theme } from '@mui/material'
import type { ReactElement } from 'react'
import {
  DATA_FIELD_CLASS,
  DATA_FIELD_LABEL_CLASS,
  DATA_FIELD_TEXT_CLASS,
  DATA_FIELD_VALUE_CLASS,
} from '../components/DataField'
import { INPUT_LABEL_GAP } from '../theme/overrides/MuiInputLabel'

/**
 * Inter-row vertical rhythm between wrapped field rows. Fixed by the design system
 * (the intra-field label→control and control→message gaps come from the fields
 * themselves), so it is deliberately not a prop — see the spec's "Spacing".
 */
export const ROW_GAP = 1.5

/** Default horizontal gap between columns, in theme spacing units. */
export const DEFAULT_COLUMN_GAP = 2

/**
 * Default label clamp. This is a *maximum*, not a reservation: a label that fits on one
 * line stays on one line, so raising the cap costs nothing where it isn't needed and only
 * spares the labels that would otherwise be truncated. Two rather than one because
 * hiding label text is the worse failure — and in a bilingual app a caption that fits in
 * English often doesn't in French, which a one-line default would silently truncate.
 */
const MAX_LABEL_LINES = 2

export interface FieldGridProps {
  /**
   * Number of columns, fixed or per-breakpoint. A responsive object is resolved
   * against the theme breakpoints (missing keys inherit the nearest smaller).
   * REQUIRED — no default: a form's column intent is a per-form decision that must
   * be explicit at the call site.
   */
  columns: number | Partial<Record<Breakpoint, number>>
  /**
   * Horizontal gap between columns, as a theme spacing multiple. The vertical
   * rhythm is fixed by the design system and is intentionally not a prop.
   * @default 2
   */
  columnGap?: number
  /**
   * Most lines a label may wrap onto before it is cut off with an ellipsis — both the
   * caption above a field and the inline label beside a checkbox / radio / switch. When
   * it is above `1` the lines are evened out rather than filled greedily, so a label
   * never orphans a single word on its last line.
   *
   * A *maximum*, not a reservation — a label that fits on one line stays on one line, so
   * the default costs no height on forms whose captions are short. `2` covers nearly
   * every label; pass `1` to force single-line truncation where a dense grid is worth
   * more than legible captions.
   *
   * Prefer widening the track over raising this above `2`: a label needing a third line
   * usually means the grid has too many columns at that breakpoint, or that one field
   * wants `span`. Alignment holds at any value — the band sizes to the tallest label in
   * the row and every control still sits on one line. Floored at `1`; to show no label at
   * all, pass `label=""` and name the field with `aria-label`.
   * @default 2
   */
  maxLabelLines?: number
  children: React.ReactNode
}

/** Sets the `--FieldGrid-columns` custom property, fixed or responsive. */
const columnVars = (theme: Theme, columns: FieldGridProps['columns']): CSSObject => {
  if (typeof columns === 'number') return { '--FieldGrid-columns': columns }
  // Emit in breakpoint order (xs→xl) so the min-width media queries cascade
  // correctly; an omitted breakpoint keeps the nearest smaller value.
  const styles: CSSObject = {}
  for (const bp of theme.breakpoints.keys) {
    const value = columns[bp]
    if (value == null) continue
    if (bp === 'xs') styles['--FieldGrid-columns'] = value
    else styles[theme.breakpoints.up(bp)] = { '--FieldGrid-columns': value }
  }
  return styles
}

/**
 * A fluid, responsive grid of form fields whose label / control / message bands
 * align across each visual row via CSS grid subgrid. Purely layout: it reads no
 * form state and needs no per-field prop to align — a field aligns by being a
 * child. The only field-side addition is an optional `span` for wide fields.
 *
 * A `DataField` aligns the same way, as a read-only field: its label lands in the
 * label band and its value on the control band, so a form that shows some values
 * and edits others keeps one pair of lines across the row.
 *
 * Non-field content (a heading, `Divider`, paragraph) goes in {@link FieldGrid.Span}.
 *
 * @example
 * ```tsx
 * <FieldGrid columns={{ xs: 1, sm: 2, lg: 3 }}>
 *   <ControlledSelect name="province" label={t('field.province')} options={...} />
 *   <ControlledDateOnlyPicker name="birthDate" label={t('field.birthDate')} />
 *   <ControlledNumberField name="income" label={t('field.income')} />
 * </FieldGrid>
 * ```
 */
const FieldGridRoot = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'columns' && prop !== 'columnGap' && prop !== 'maxLabelLines',
})<FieldGridProps>(({ theme, columns, columnGap = DEFAULT_COLUMN_GAP, maxLabelLines = MAX_LABEL_LINES }) => ({
  display: 'grid',
  gridTemplateColumns: 'repeat(var(--FieldGrid-columns, 1), minmax(0, 1fr))',
  columnGap: theme.spacing(columnGap),
  // The inter-row gutter. Within a field the label/control/message gutter is
  // collapsed to 0 by the subgrid rules below, so this applies only between rows.
  rowGap: theme.spacing(ROW_GAP),
  alignItems: 'start',
  ...columnVars(theme, columns),

  // Outside the `@supports` blocks: wrapping doesn't depend on subgrid, so it applies
  // on both paths. MUI's InputLabel root is `nowrap` + `textOverflow: ellipsis`, which
  // truncates a long caption on one line; this lets it wrap up to `maxLabelLines` (MUI's
  // own `overflow: hidden` supplies the clamp's ellipsis). The row's label band then
  // sizes to the tallest label and `alignSelf: 'end'` keeps the controls aligned.
  //
  // `text-wrap: balance` evens the lines out. Without it a label fills the first line
  // and orphans a single word on the last, which reads as a mistake at label size.
  // Where a clamp is set the balancing is spec'd to happen *within* the clamped lines,
  // so the two interact correctly; browsers lacking it fall back to greedy wrapping.
  //
  // One rule for both label kinds — the caption above a field and the inline label
  // beside a checkbox / radio / switch — so they cannot drift apart. Each selector
  // only strictly needs a subset, but the extras are no-ops on the other: a
  // Typography is already `normal`, and InputLabel already carries `overflow: hidden`
  // (stating it here means the clamp no longer depends on MUI keeping it).
  //
  // What can't be shared is *getting the space to wrap into*: a caption owns a
  // full-width band, while a selection control's label is a sibling of the glyph and
  // needs a shrinkable track — see the FormControlLabel rules below. That's layout,
  // not text.
  // A `DataField`'s label is in the list for the same reason: it sits in the label
  // band beside the captions, so it has to wrap and clamp the way they do.
  [`& .MuiFormControl-root > .MuiInputLabel-root, & > .MuiFormControlLabel-root > .MuiFormControlLabel-label, & .${DATA_FIELD_LABEL_CLASS}`]:
    {
      whiteSpace: 'normal',
      display: '-webkit-box',
      WebkitBoxOrient: 'vertical',
      // Floored at one: a clamp of 0 would leave a label in the accessibility tree while
      // clipping it to nothing on screen. A field that should show no label passes
      // `label=""` and names itself with `aria-label`, which renders an empty band at any
      // clamp — so 0 has no use this wouldn't serve worse.
      WebkitLineClamp: Math.max(1, maxLabelLines),
      overflow: 'hidden',
      textWrap: 'balance',
    },

  '@supports (grid-template-rows: subgrid)': {
    // Each field spans the three parent bands and maps its inner parts onto them
    // via subgrid. `rowGap: 0` overrides the inherited inter-row gutter so the
    // intra-field bands stay tight while rows keep ROW_GAP between them. Covers the
    // direct FormControl, a bare checkbox/switch (FormControlLabel), and the
    // Autocomplete wrapper whose FormControl is nested one level deeper (its
    // wrapper re-subgrids, then the inner FormControl re-subgrids onto it).
    '& > .MuiFormControl-root, & > .MuiFormControlLabel-root, & > .MuiAutocomplete-root, & > .MuiAutocomplete-root > .MuiFormControl-root':
      {
        display: 'grid',
        gridRow: 'span 3',
        gridTemplateRows: 'subgrid',
        rowGap: 0,
        minWidth: 0,
      },
    // Pin the three parts to explicit bands by class, not DOM order — so a field
    // with no label still aligns (its label band is simply left empty). Descendant
    // combinator so the FormControl nested inside an Autocomplete is covered too.
    '& .MuiFormControl-root > .MuiInputLabel-root': { gridRow: 1, alignSelf: 'end' },
    // `minWidth: 0` for the same reason as the field root above: as grid items these
    // boxes default to a min-content floor. A plain input has none to speak of, but a
    // picker's sections container carries a baseline `width: 182px`, so without this it
    // refuses to shrink past ~182px + adornment and overflows into the column gap.
    '& .MuiFormControl-root > .MuiInputBase-root, & .MuiFormControl-root > .MuiPickersInputBase-root': {
      gridRow: 2,
      alignSelf: 'start',
      minWidth: 0,
    },
    '& .MuiFormControl-root > .MuiFormHelperText-root': { gridRow: 3, alignSelf: 'start' },
    // A bare checkbox (FormControlLabel) is treated like a field: it spans the
    // three bands with its interactive row pinned to the control band, with the
    // control's own 8px gap restored over the inherited column gap.
    //
    // Two named tracks rather than `gridAutoColumns: max-content`, which never shrinks:
    // the glyph keeps its intrinsic width and the label takes a shrinkable `1fr`, so it
    // wraps within the cell instead of overflowing it. Naming them also makes placement
    // total — two children, two columns, both pinned to row 2 by the rule below — so no
    // auto-flow direction is involved.
    '& > .MuiFormControlLabel-root': {
      gridTemplateColumns: 'max-content minmax(0, 1fr)',
      alignItems: 'center',
      columnGap: theme.spacing(1),
    },
    '& > .MuiFormControlLabel-root > *': { gridRow: 2 },

    // A `DataField` is a read-only field: its label joins the captions in the label
    // band and its value sits on the control band, so a "Balance / $1,932.78" pair
    // reads on the same two lines as the inputs it stands among. It reaches the bands
    // in two hops, like the Autocomplete above — the root subgrids onto the parent,
    // the text stack re-subgrids onto the root — because the icon is the label/value
    // stack's sibling, not its parent.
    [`& > .${DATA_FIELD_CLASS}`]: {
      display: 'grid',
      gridRow: 'span 3',
      gridTemplateRows: 'subgrid',
      gridTemplateColumns: 'max-content minmax(0, 1fr)',
      // The icon carries its own gap (below) instead of the grid: a column gap would
      // survive an absent icon and indent the label out of line with its neighbours',
      // the 0-wide track it sits in not being enough to collapse it.
      columnGap: 0,
      rowGap: 0,
      minWidth: 0,
      // The interactive presentation bleeds its hover box past the text with negative
      // block margins; vertically that would shift the whole pair off the bands, and
      // on a subgrid the padding it offsets would eat into the tracks. The bands own
      // the vertical box here — the sideways bleed, which lines the text up with
      // non-interactive siblings, is untouched.
      marginBlock: 0,
      paddingBlock: 0,
    },
    // The icon addressed as "the child that isn't the text": the tile presentation
    // takes no className, and this also keeps the two rules on disjoint elements
    // rather than relying on which one is more specific. Beside the value, centered
    // on it, like an input's start adornment.
    [`& > .${DATA_FIELD_CLASS} > *:not(.${DATA_FIELD_TEXT_CLASS})`]: {
      gridColumn: 1,
      gridRow: 2,
      alignSelf: 'center',
      marginRight: theme.spacing(1),
    },
    [`& > .${DATA_FIELD_CLASS} > .${DATA_FIELD_TEXT_CLASS}`]: {
      gridColumn: 2,
      display: 'grid',
      gridRow: 'span 3',
      gridTemplateRows: 'subgrid',
      rowGap: 0,
      minWidth: 0,
    },
    // The same air under it that a caption carries, so the two texts sit on one line:
    // the band bottom-aligns the boxes, and a caption's box stops `INPUT_LABEL_GAP`
    // short of the edge.
    [`& .${DATA_FIELD_TEXT_CLASS} > .${DATA_FIELD_LABEL_CLASS}`]: {
      gridRow: 1,
      alignSelf: 'end',
      marginBottom: `${INPUT_LABEL_GAP}px`,
    },
    // Centered in the band rather than started like an input, because what has to
    // line up is the *text*: the input's own value is centered in its 44px box, so a
    // 20px line started at the top of that band would sit half a control above it.
    [`& .${DATA_FIELD_TEXT_CLASS} > .${DATA_FIELD_VALUE_CLASS}`]: {
      gridRow: 2,
      alignSelf: 'center',
      minWidth: 0,
    },
  },

  // Fallback where subgrid is unsupported: reserve the full label band and a one-line
  // message band so fields stay "usually aligned" rather than breaking. Tracks
  // `maxLabelLines`, so raising the clamp keeps the two paths in step.
  '@supports not (grid-template-rows: subgrid)': {
    '& .MuiFormControl-root .MuiInputLabel-root': { minHeight: `calc(${Math.max(1, maxLabelLines)} * 1.35em)` },
    '& .MuiFormControl-root .MuiFormHelperText-root': { minHeight: '1.3em' },
  },
}))

export interface FieldGridSpanProps {
  /**
   * Columns to occupy. Defaults to the full row so the content lands on its own
   * line and separates the field groups above and below.
   * @default 'full'
   */
  span?: number | 'full'
  children: React.ReactNode
}

/**
 * Places arbitrary NON-field content into the grid flow — a section heading, a
 * `Divider`, an explanatory paragraph. Renders a plain cell (not the three-band
 * subgrid), full width by default. Fields do not use this; they carry their own
 * `span` prop.
 */
const FieldGridSpanRoot = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'span',
})<FieldGridSpanProps>(({ span = 'full' }) => ({
  gridColumn: span === 'full' ? '1 / -1' : `span ${span}`,
  // A partial span shares its row group with the fields beside it, whose label /
  // control / message bands are three parent rows. Placed in one row it lands in
  // the label band and stretches it to the cell's height, pushing those labels
  // (`alignSelf: 'end'`) down to sit at the bottom of it. Spanning the three bands
  // keeps the cell's height out of any single band, so the fields keep their own
  // rhythm and the cell sits alongside them.
  //
  // Only the partial span: a full-width cell already owns its row, and three rows
  // there would leave the two collapsed band gutters as dead space under a Divider
  // or a heading. And only where the bands exist — the fallback path below is one
  // row per field.
  ...(span !== 'full' && { '@supports (grid-template-rows: subgrid)': { gridRow: 'span 3' } }),
}))

const FieldGridSpanCell = ({ span, children }: FieldGridSpanProps): ReactElement => (
  <FieldGridSpanRoot span={span}>{children}</FieldGridSpanRoot>
)

const FieldGridBase = ({ columns, columnGap, maxLabelLines, children }: FieldGridProps): ReactElement => (
  <FieldGridRoot columns={columns} columnGap={columnGap} maxLabelLines={maxLabelLines}>
    {children}
  </FieldGridRoot>
)

/** `FieldGrid` + its compound `FieldGrid.Span`. */
export const FieldGrid: typeof FieldGridBase & { Span: typeof FieldGridSpanCell } = Object.assign(FieldGridBase, {
  Span: FieldGridSpanCell,
})
