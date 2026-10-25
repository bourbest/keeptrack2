import { Box, ButtonBase, Stack, type SxProps, type Theme } from '@mui/material'
import { ArrowRight, type LucideIcon } from 'lucide-react'
import { type HTMLAttributeAnchorTarget, type MouseEvent, type ReactNode } from 'react'
import { withFieldSpan, type FieldLayoutProps } from '../field-grid/fieldSpan'
import { schemePalette, type PaletteColorKey } from '../theme/vars'
import { Eyebrow, FieldLabel, FieldValue, Placeholder } from '../typography'
import Icon from './Icon'
import IconTile, { type IconTileColor } from './IconTile'

interface DataFieldBaseProps {
  /** The label above the value (e.g. "Merchant", "Created on"). */
  label: ReactNode
  /**
   * The value shown under the label — plain text, a formatted date/currency, a
   * link, a `StatusChip`, anything. Formatting is the caller's job (use
   * `@ds/core/utils` / date-fns); the atom only owns the typography and the
   * empty rule. `null` / `undefined` / `''` render as the em-dash placeholder.
   */
  value: ReactNode
  /**
   * The value before a change. When set, the field reads `previous → value`: the
   * previous value struck through and disabled, then an arrow, then the current
   * one. `null` / `''` means it was unset and shows as the em-dash; leave it
   * `undefined` for a plain field.
   */
  previousValue?: ReactNode
  /**
   * Text color of the value — any palette key (`'success'`, `'error'`, …).
   * The label, the em-dash placeholder and a `previousValue` stay muted.
   */
  color?: PaletteColorKey
  /**
   * Optional leading lucide icon, passed by reference — `icon={Store}`, not
   * `icon={<Store />}`. Same typed-icon contract as `IconTile` / `SideBar`.
   */
  icon?: LucideIcon
  /**
   * How the `icon` is presented: `'plain'` *(default)* is the quiet muted metadata
   * glyph; `'tile'` promotes it to a palette-tinted `IconTile` when a field wants
   * more presence. The plain glyph is never recolorable, keeping metadata rows uniform.
   */
  iconVariant?: 'plain' | 'tile'
  /**
   * Tint of the `IconTile` when `iconVariant` is `'tile'` — any palette key.
   * Default: `'primary'`. Ignored by the plain glyph.
   */
  iconColor?: IconTileColor
  /**
   * How the `label` reads: `'default'` *(default)* is the standard `FieldLabel`;
   * `'eyebrow'` renders a compact uppercase `Eyebrow` above the value, for a
   * summary strip that wants the label/value pairs to read as small eyebrows.
   */
  labelVariant?: 'default' | 'eyebrow'
  /**
   * Which edge the label and value line up on: `'left'` *(default)* is every
   * metadata strip; `'right'` pushes the pair to the end of its cell and
   * right-aligns both lines, for a figures strip whose numbers have to line up on
   * their right edge (a totals row ahead of a row of `StatCard`s).
   */
  align?: 'left' | 'right'
  /** Styling escape hatch applied to the field root. */
  sx?: SxProps<Theme>
}

/**
 * Optional call-to-action: turns the whole field into a link (`href`) XOR a
 * button (`onClick`), never both — the same behavior split as `ActionMenu`'s
 * `ActionItem`. Omit both for a plain, non-interactive field. `href` renders a
 * real `<a>`, so `mailto:` / `tel:` / external URLs work as-is; `target='_blank'`
 * adds the safe `rel`.
 */
type DataFieldAction =
  | { href: string; target?: HTMLAttributeAnchorTarget; onClick?: never }
  | { href?: never; target?: never; onClick: (event: MouseEvent<HTMLElement>) => void }
  | { href?: never; target?: never; onClick?: never }

export type DataFieldProps = DataFieldBaseProps & DataFieldAction & FieldLayoutProps

// Stable classes on the parts, so `FieldGrid` can map them onto its label and
// control bands by name — a styled-component reference in the selector would be
// an opaque generated class, and these have to be addressable from the grid, one
// level up. The icon needs none: it is "the child that isn't the text", which is
// also the only way to reach the tile presentation (`IconTile` takes no class).
export const DATA_FIELD_CLASS = 'DsDataField-root'
export const DATA_FIELD_TEXT_CLASS = 'DsDataField-text'
export const DATA_FIELD_LABEL_CLASS = 'DsDataField-label'
export const DATA_FIELD_VALUE_CLASS = 'DsDataField-value'

// The one placeholder for a missing value, locked here so no screen invents its
// own ("N/A", "-", blank). Matches the DataGrid's empty-cell discipline.
const EM_DASH = '—'

// A value is "missing" only for these three — `0`, `false`, and other falsy-but-
// real values still render as themselves.
const isEmptyValue = (value: ReactNode): boolean => value === null || value === undefined || value === ''

// The clickable presentation (href/onClick): same row as the plain field, given
// a hover background + focus target. A small negative margin bleeds the hover
// past the padding so the text still lines up with non-interactive siblings.
// `fit-content` keeps the hover/focus box on the label+value rather than running
// the width of the cell — and, not being `auto`, it also opts the field out of a
// flex parent's `stretch` / a grid cell's `justify-self`. It still never exceeds
// the space available, so a long value truncates as before.
const interactiveRootSx: SxProps<Theme> = {
  display: 'flex',
  justifyContent: 'flex-start',
  alignItems: 'center',
  gap: 1,
  width: 'fit-content',
  textAlign: 'left',
  borderRadius: 1,
  px: 1,
  py: 0.75,
  mx: -1,
  my: -0.75,
  transition: (theme) => theme.transitions.create('background-color'),
  '&:hover': { backgroundColor: (theme) => schemePalette(theme).action.hover },
}

// Right-aligned interactive field: `fit-content` leaves nothing pushing the box to
// the end of its cell, so an auto left margin does it — which also drops the hover
// bleed on that side, the side no longer lining up with its siblings.
const alignEndRootSx: SxProps<Theme> = { justifyContent: 'flex-end', textAlign: 'right', ml: 'auto' }

/**
 * The repeatable `icon + label + value` unit of a metadata strip — the
 * "Merchant / Created by / Created on" fields on a detail page, an applicant
 * card's rows. The consumer arranges many `DataField`s into whatever grid/flex
 * a screen needs; the atom owns only the single unit: the label/value typography
 * (via the §9a roster, so the dev never picks a variant) and the em-dash rule
 * for an empty value.
 *
 * The value is an arbitrary node, so it still composes — a `StatusChip`, a
 * formatted amount, a link — but a `null` / `undefined` / `''` always collapses
 * to a muted em-dash `Placeholder`, never raw null or a bespoke stand-in.
 *
 * The leading `icon` is a quiet muted glyph by default; set `iconVariant='tile'`
 * to promote it to a palette-tinted `IconTile` (tint via `iconColor`) when a
 * field wants more presence.
 *
 * Set `previousValue` to show a change as `previous → value`, the previous value
 * struck through and disabled.
 *
 * Set `align='right'` for a figures strip whose numbers line up on their right
 * edge — the pair moves to the end of its cell and both lines right-align.
 *
 * Pass `href` or `onClick` to make the whole field a call-to-action (a contact
 * `mailto:` / `tel:`, a "view detail" link): the row gains a hover background
 * and becomes a link or button. Omit both for a plain field.
 *
 * Inside a `FieldGrid` it is a read-only field — a direct child, not wrapped in
 * `FieldGrid.Span`: the label joins the captions in the label band and the value
 * sits on the control band, level with the inputs' own text, so a form that shows
 * some values and edits others reads on one pair of lines. `span` widens it over
 * more columns, exactly as on an input.
 */
const DataField = ({
  label,
  value,
  previousValue,
  color,
  icon,
  iconVariant = 'plain',
  iconColor,
  labelVariant = 'default',
  align = 'left',
  span,
  sx,
  ...action
}: DataFieldProps) => {
  const alignEnd = align === 'right'
  const renderValue = (node: ReactNode, className?: string, colorKey?: PaletteColorKey) =>
    isEmptyValue(node) ? (
      <Placeholder className={className}>{EM_DASH}</Placeholder>
    ) : (
      <FieldValue
        className={className}
        sx={colorKey ? (theme) => ({ color: schemePalette(theme)[colorKey].main }) : undefined}
      >
        {node}
      </FieldValue>
    )
  const content = (
    <>
      {/* Bare icon: a muted metadata glyph naming nothing on its own — the label is
          the accessible name — so it stays decorative and quiet. The `tile` variant
          renders a tinted `IconTile` instead (also decorative / aria-hidden). */}
      {icon &&
        (iconVariant === 'tile' ? (
          <IconTile icon={icon} color={iconColor} size="sm" />
        ) : (
          <Icon icon={icon} size="sm" color="action" />
        ))}
      {/* min-width:0 lets a long value truncate inside a flex/grid cell instead of
          overflowing the field. `useFlexGap` puts the label→value air in `gap`
          rather than a margin on the value, so a `FieldGrid` can collapse it with
          one `rowGap: 0` when the pair is spread across its bands. */}
      <Stack
        spacing={0.25}
        useFlexGap
        className={DATA_FIELD_TEXT_CLASS}
        sx={{ minWidth: 0, textAlign: alignEnd ? 'right' : undefined }}
      >
        {labelVariant === 'eyebrow' ? (
          <Eyebrow className={DATA_FIELD_LABEL_CLASS}>{label}</Eyebrow>
        ) : (
          <FieldLabel className={DATA_FIELD_LABEL_CLASS}>{label}</FieldLabel>
        )}
        {previousValue === undefined ? (
          renderValue(value, DATA_FIELD_VALUE_CLASS, color)
        ) : (
          // Real <del>/<ins>, so the change is readable by role (deletion /
          // insertion), not only by the strike-through. The value class moves to
          // the row so a FieldGrid still puts the pair on its control band.
          <Stack
            direction="row"
            flexWrap="wrap"
            alignItems="center"
            columnGap={0.5}
            justifyContent={alignEnd ? 'flex-end' : undefined}
            className={DATA_FIELD_VALUE_CLASS}
          >
            <Box component="del" sx={{ color: (theme) => schemePalette(theme).text.disabled }}>
              {renderValue(previousValue)}
            </Box>
            <Icon icon={ArrowRight} size="sm" color="disabled" aria-hidden />
            <Box component="ins" sx={{ textDecoration: 'none' }}>
              {renderValue(value, undefined, color)}
            </Box>
          </Stack>
        )}
      </Stack>
    </>
  )

  // Merge the interactive layout with any caller `sx` (which may itself be an array).
  const rootSx = withFieldSpan(span, [
    interactiveRootSx,
    alignEnd && alignEndRootSx,
    ...(Array.isArray(sx) ? (sx as SxProps<Theme>[]) : [sx]),
  ] as SxProps<Theme>)

  if (action.href !== undefined) {
    return (
      <ButtonBase
        component="a"
        href={action.href}
        target={action.target}
        rel={action.target === '_blank' ? 'noopener noreferrer' : undefined}
        className={DATA_FIELD_CLASS}
        sx={rootSx}
      >
        {content}
      </ButtonBase>
    )
  }

  if (action.onClick) {
    return (
      <ButtonBase onClick={action.onClick} className={DATA_FIELD_CLASS} sx={rootSx}>
        {content}
      </ButtonBase>
    )
  }

  return (
    <Stack
      direction="row"
      spacing={1}
      useFlexGap
      alignItems="center"
      justifyContent={alignEnd ? 'flex-end' : undefined}
      className={DATA_FIELD_CLASS}
      sx={withFieldSpan(span, sx)}
    >
      {content}
    </Stack>
  )
}

DataField.displayName = 'DataField'

export default DataField
