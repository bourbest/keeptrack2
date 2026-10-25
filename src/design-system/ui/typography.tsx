import { Typography, type SxProps, type TypographyProps } from '@mui/material'
import { styled, type CSSObject, type Theme } from '@mui/material/styles'
import { useForkRef } from '@mui/material/utils'
import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ElementType,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react'
import { schemePalette } from './theme/vars'

/**
 * Semantic typography roster — name the *role*, not the level.
 *
 * Each component locks a visual `variant` and a semantic HTML element, so devs
 * pick by meaning (`<SectionTitle>`), never by guessing `variant`/`component`.
 * That keeps the same conceptual thing rendering identically everywhere and
 * keeps heading levels tied to document structure (a11y), not looks.
 *
 * The set is intentionally **closed**: a new need is a new named role added
 * here deliberately — not a generic `level` prop and never a raw
 * `<Typography variant=…>` (including inside other components).
 */

// The sx object form, with the function/array members of `SxProps` stripped off
// (so we can re-wrap them around the locked variant below).
type SxObject = Exclude<SxProps<Theme>, ((theme: Theme) => unknown) | readonly unknown[]>

// Type-identity props a role *owns*. Overriding them via `sx` defeats the whole
// point of the roster — the role is supposed to BE the weight/family/size, so a
// new look is a new role, not a one-off override. Forbidden at the type level
// (`never`) rather than by convention. Layout/color sx (`mt`, `color`, …) stays
// allowed.
type LockedSxKeys =
  | 'font'
  | 'fontFamily'
  | 'fontSize'
  | 'fontStyle'
  | 'fontWeight'
  | 'lineHeight'
  | 'letterSpacing'
  | 'textTransform'
  | 'typography'

// Intersect (don't `Omit`) so the full sx surface — shorthands (`mt`, `px`),
// `color`, selectors, the index signature — is preserved; only the locked keys
// are narrowed to `never`, which makes passing a value for them a type error.
type RoleSxObject = SxObject & Partial<Record<LockedSxKeys, never>>

/** `sx` minus the typography-identity keys a role owns (see {@link LockedSxKeys}). */
export type RoleSx = RoleSxObject | ((theme: Theme) => RoleSxObject) | readonly (boolean | RoleSxObject)[]

export type NamedTypographyProps = Omit<TypographyProps, 'variant' | 'component' | 'sx'> & { sx?: RoleSx }

/**
 * True while the element is actually clipped (`scrollWidth > clientWidth`) — i.e.
 * a `noWrap` line is showing its ellipsis. Re-measures on resize (ResizeObserver)
 * and whenever `children` change (a content swap inside a fixed-size box may not
 * move the box, so the observer alone wouldn't fire). When `enabled` is false it
 * stays `false` and attaches no observer, so non-truncating text pays nothing.
 */
const useIsTruncated = (enabled: boolean, children: ReactNode) => {
  const ref = useRef<HTMLElement>(null)
  const [truncated, setTruncated] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!enabled || !el) {
      setTruncated(false)
      return
    }
    const measure = () => setTruncated(el.scrollWidth > el.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [enabled, children])
  return [ref, truncated] as const
}

const createRole = (
  variant: TypographyProps['variant'],
  component: ElementType,
  styles?: (theme: Theme) => CSSObject,
  displayName?: string,
) => {
  // `styled` owns the base, theme-aware styling; the thin wrapper locks the
  // variant + element (React 19 ignores defaultProps on function components,
  // so they can't be defaulted that way).
  // Cast away the OverridableComponent generics so a dynamic `component`
  // (ElementType) type-checks cleanly.
  const Styled = styled(Typography)(({ theme, noWrap }) => ({
    ...(styles ? styles(theme) : {}),
    // MUI's `noWrap` sets the overflow/text-overflow/white-space triplet, but it
    // only clips on a block box — these roles render as <span> (inline), so
    // truncation silently no-ops. Adding display:block + min-width:0 (the flex
    // ellipsis gotcha) when noWrap is set makes it Just Work, so devs no longer
    // hand-write `sx={{ display: 'block' }}`. User sx still layers on top.
    ...(noWrap ? { display: 'block', minWidth: 0 } : {}),
  })) as ComponentType<TypographyProps & { component?: ElementType; ref?: Ref<HTMLElement> }>
  // When `noWrap` clips a string child, surface the full text via the native
  // `title` attribute (browser tooltip) — only while actually truncated, so
  // fully-visible text gets no tooltip. Needs a ref to measure the DOM node;
  // `styled` forwards it, and `useForkRef` keeps a caller-supplied ref working.
  // Non-string children can't be a `title`, so they opt out.
  const Role = ({ ref: forwardedRef, title, ...props }: NamedTypographyProps & { ref?: Ref<HTMLElement> }) => {
    const enabled = !!props.noWrap && typeof props.children === 'string'
    const [measureRef, truncated] = useIsTruncated(enabled, props.children)
    const handleRef = useForkRef(measureRef, forwardedRef)
    const autoTitle = enabled && truncated ? (props.children as string) : undefined
    return <Styled ref={handleRef} variant={variant} component={component} title={title ?? autoTitle} {...props} />
  }
  Role.displayName = displayName
  return Role
}

/** Page-level heading (`<h1>`) — the title a screen is about. */
export const PageTitle = createRole('h4', 'h1', () => ({ fontWeight: 600 }), 'PageTitle')
/** A top-level section of a page (`<h2>`). */
export const SectionTitle = createRole('h5', 'h2', () => ({ fontWeight: 600 }), 'SectionTitle')
/** A labeled group within a section (`<h3>`). */
export const SubsectionTitle = createRole('h6', 'h3', () => ({ fontWeight: 600 }), 'SubsectionTitle')

/** Descriptive deck directly under a {@link PageTitle} or {@link SectionTitle}. */
export const Subtitle = createRole('subtitle1', 'p', (t) => ({ color: schemePalette(t).text.secondary }), 'Subtitle')
/** The smaller deck under a card / subsection title — the `subtitle2` sibling of
 *  {@link Subtitle}. Always the one that pairs with {@link SubsectionTitle}: a
 *  subsection heading takes this deck, never `Subtitle`. */
export const SubsectionSubtitle = createRole(
  'subtitle2',
  'p',
  (t) => ({ color: schemePalette(t).text.disabled }),
  'SubsectionSubtitle',
)
/** Running / descriptive copy. */
export const BodyText = createRole('body1', 'p', undefined, 'BodyText')
/** The label above a value. */
export const FieldLabel = createRole(
  'body2',
  'span',
  (t) => ({ color: schemePalette(t).text.secondary, fontWeight: 500 }),
  'FieldLabel',
)
/** A muted qualifier inline beside a FieldLabel or section title (e.g. "Optional"). */
export const FieldSecondaryLabel = createRole(
  'caption',
  'span',
  (t) => ({ color: schemePalette(t).text.disabled }),
  'FieldSecondaryLabel',
)
/** An 11/16 label a step under {@link FieldLabel}, for dense components (a header
 *  "Overall", a stage's status line). The label-side sibling of {@link DenseDisplayValue}. */
export const DenseLabel = createRole(
  'caption',
  'span',
  (t) => ({
    fontSize: '0.6875rem',
    lineHeight: 16 / 11,
    letterSpacing: 'normal',
    fontWeight: 500,
    color: schemePalette(t).text.secondary,
  }),
  'DenseLabel',
)
/** A displayed value. */
export const FieldValue =createRole('body1', 'span', () => ({ overflowWrap: 'anywhere' }), 'FieldValue')
/** An emphasized value — same size as FieldValue but bold, for the focal item
 *  in a cluster (e.g. an account name above a muted email). */
export const StrongValue = createRole(
  'body1',
  'span',
  () => ({ fontWeight: 700, overflowWrap: 'anywhere' }),
  'StrongValue',
)
/** A prominent, focal value (KPI number, total, hero amount). */
export const DisplayValue = createRole('h4', 'span', () => ({ fontWeight: 700 }), 'DisplayValue')
/** The focal value on a compact tile — the smaller sibling of {@link DisplayValue},
 *  for a dense row of stats (a term above its rate) where the full 31px number
 *  would dominate the surrounding copy. Still the *value* role, not a heading. */
export const CompactDisplayValue = createRole('h6', 'span', () => ({ fontWeight: 700 }), 'CompactDisplayValue')
/** The last step of the value ladder — body-size and bold, for a figure on a tile
 *  no taller than a chip (`StatCard size="xs"`), where even {@link CompactDisplayValue}
 *  would set the tile's height. Still the *value* role: it stays bold so the number
 *  outweighs the caption-size label above it. */
export const DenseDisplayValue = createRole('body2', 'span', () => ({ fontWeight: 700 }), 'DenseDisplayValue')
/**
 * The `HelperText` role's own type and color — 12/16 in the scheme-independent
 * `text.hint` grey, a step below `caption`. Exported so the `MuiFormHelperText`
 * theme override renders a field's message from this same source: a hint under an
 * input and a standalone `<HelperText>` are one piece of text, not two that agree.
 */
export const helperTextStyle = (t: Theme): CSSObject => ({
  fontSize: '0.75rem',
  lineHeight: 16 / 12,
  letterSpacing: 'normal',
  color: schemePalette(t).text.hint,
})

/** Guidance tied to a control / section, outside a standard field. */
export const HelperText = createRole('caption', 'p', helperTextStyle, 'HelperText')
/**
 * A muted, italic stand-in for a value that isn't set yet — a pending amount, an
 * empty cell, a not-yet-available field. Same quiet grey as {@link HelperText},
 * italicized so it reads as a placeholder rather than real data. Inline (`<span>`),
 * so it drops into a table cell or beside a value.
 */
export const Placeholder = createRole(
  'caption',
  'span',
  (t) => ({ color: schemePalette(t).text.secondary, fontStyle: 'italic' }),
  'Placeholder',
)
/** Secondary / metadata text. */
export const Caption = createRole('caption', 'span', (t) => ({ color: schemePalette(t).text.secondary }), 'Caption')
/** The emphasized value on a meta row — the full-contrast, semibold counterpart to
 *  the muted {@link Caption} label it follows (`Beneficiary: Albert Testname`), sized
 *  to match so the pair reads as one line. Pairs with {@link Dash} as the separator. */
export const MetaValue = createRole('caption', 'span', () => ({ fontWeight: 600 }), 'MetaValue')
/**
 * A faint italic annotation attached to a piece of content — a timestamp, an
 * "edited" marker, an inline note. Unlike {@link Caption} (upright, fixed grey),
 * it *inherits* the surrounding text colour and dims it via opacity, so it reads
 * as muted metadata on a plain surface **and** rides a coloured surface (e.g. the
 * primary-filled side of a chat bubble) without going invisible. Inline (`<span>`).
 */
export const Annotation = createRole(
  'caption',
  'span',
  () => ({ fontStyle: 'italic', color: 'inherit', opacity: 0.7 }),
  'Annotation',
)
/** A muted inline separator for meta rows — e.g. `#123 – Name – Merchant`. Use it
 *  instead of hand-writing `<Caption>-</Caption>` so separators read identically
 *  everywhere. Decorative, so it's hidden from assistive tech. */
export const Dash = (): ReactElement => (
  <Caption aria-hidden sx={{ color: 'text.disabled' }}>
    –
  </Caption>
)
/** Small muted eyebrow over a title (e.g. a merchant name above a page heading).
 *  Normal case — not the heavy uppercase/letter-spaced Material "overline" look. */
export const Overline = createRole(
  'overline',
  'span',
  (t) => ({
    textTransform: 'none',
    letterSpacing: 'normal',
    fontSize: '0.875rem',
    fontWeight: 500,
    lineHeight: 1.5,
    color: schemePalette(t).text.secondary,
  }),
  'Overline',
)
/** The uppercase, letter-spaced section eyebrow (the classic Material "overline"
 *  look) — for structural headers like a sidebar's "NAVIGATION" label. Distinct
 *  from {@link Overline}, which is intentionally normal-case. */
export const FieldSectionTitle = createRole(
  'overline',
  'span',
  (t) => ({
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    fontSize: '0.875rem',
    fontWeight: 600,
    lineHeight: 1.4,
    color: schemePalette(t).text.secondary,
  }),
  'FieldSectionTitle',
)
/**
 * A compact uppercase eyebrow — the small label above a card/stage title (e.g.
 * "CURRENT STAGE" over "Prequalification"). Caption-sized so it stays clearly
 * subordinate to the title it sits above, unlike the larger structural
 * {@link FieldSectionTitle}; a general content eyebrow, not the sidebar-specific
 * {@link NavSectionTitle}.
 */
export const Eyebrow = createRole(
  'caption',
  'span',
  (t) => ({
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    fontWeight: 600,
    color: schemePalette(t).text.secondary,
  }),
  'Eyebrow',
)
/** Uppercase 10px text inside a filled pill or badge. Collapsed line and inherited
 *  color, so the pill owns the height, fill and contrast text. */
export const BadgeLabel = createRole(
  'caption',
  'span',
  () => ({
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    fontSize: '0.625rem',
    fontWeight: 600,
    lineHeight: 1,
    color: 'inherit',
  }),
  'BadgeLabel',
)
/**
 * The section eyebrow inside a navigation sidebar — a smaller, lighter, more
 * letter-spaced uppercase label than {@link FieldSectionTitle}, matching the
 * dashboard nav design (e.g. a "Quick Actions" group heading). Distinct from
 * {@link FieldSectionTitle}, which is the larger structural header.
 */
export const NavSectionTitle = createRole(
  'overline',
  'span',
  (t) => ({
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    fontSize: '0.6875rem',
    fontWeight: 600,
    lineHeight: 2,
    color: schemePalette(t).text.disabled,
  }),
  'NavSectionTitle',
)
/**
 * A block of monospace code — a copy-pasteable CLI command or snippet, shown
 * full-width on a tinted surface that scrolls horizontally rather than wrapping.
 * Renders a semantic `<code>` element.
 */
export const CodeBlock = createRole(
  'body2',
  'code',
  (t) => ({
    display: 'block',
    padding: t.spacing(1, 1.5),
    borderRadius: 4,
    backgroundColor: schemePalette(t).action.hover,
    fontFamily: 'monospace',
    fontSize: 14,
    whiteSpace: 'pre',
    overflowX: 'auto',
  }),
  'CodeBlock',
)
/**
 * A wrapping block of monospace output — a JSON / state readout, a logged value,
 * or command output shown on a tinted surface. Unlike {@link CodeBlock} (a single
 * copy-pasteable snippet that preserves lines and scrolls horizontally), this
 * **wraps** long lines, so a multi-line dump stays readable without a scrollbar.
 * Renders a semantic `<pre>`.
 */
export const CodeReadout = createRole(
  'body2',
  'pre',
  (t) => ({
    margin: 0,
    padding: t.spacing(1.5, 2),
    borderRadius: 4,
    backgroundColor: schemePalette(t).action.hover,
    fontFamily: 'monospace',
    fontSize: 13,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  }),
  'CodeReadout',
)
/**
 * An inline monospace identifier — a type/enum name, a prop, a value shown within
 * running text or a table cell. The inline sibling of {@link CodeBlock} (a
 * copy-pasteable block) and {@link CodeReadout} (a wrapping dump): it sits on the
 * baseline of the surrounding text at an em-relative size and renders a semantic
 * `<code>` element.
 */
export const InlineCode = createRole(
  'body2',
  'code',
  () => ({ fontFamily: 'monospace', fontSize: '0.875em' }),
  'InlineCode',
)
/** Legal / regulatory fine print (multi-sentence). */
export const Disclaimer = createRole(
  'caption',
  'p',
  (t) => ({ color: schemePalette(t).text.secondary, lineHeight: 1.6 }),
  'Disclaimer',
)
/**
 * A quiet, left-bordered pull-quote callout — an emphasized excerpt set apart
 * from running copy (a thesis line, a key objection). Renders a semantic
 * `<blockquote>`; its muted color flows to the text inside, so the body roles
 * within (`BodyText`, …) read as part of the quote.
 */
export const Quote = createRole(
  'body1',
  'blockquote',
  (t) => ({
    margin: 0,
    paddingLeft: t.spacing(2),
    paddingTop: t.spacing(0.5),
    paddingBottom: t.spacing(0.5),
    borderLeft: `3px solid ${schemePalette(t).primary.main}`,
    color: schemePalette(t).text.secondary,
  }),
  'Quote',
)
