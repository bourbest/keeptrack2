import type { SxProps, Theme } from '@mui/material'

/**
 * The one layout prop a `FieldGrid` child shares: how many columns it occupies.
 * Alignment inside a `FieldGrid` needs no prop — this is only for the occasional
 * wide field. It has no effect outside a `FieldGrid`.
 *
 * Here rather than beside the inputs because it isn't an input concern: the
 * read-only `DataField` takes it too, and `components/` must not reach into
 * `input/`. `@ds/ui`'s public API is unchanged — `input/utils` re-exports both.
 */
export interface FieldLayoutProps {
  /** Columns to occupy inside a `FieldGrid`. `'full'` spans every column. Omit for one column. */
  span?: number | 'full'
}

/**
 * Merges a `FieldGrid` `span` into a field's existing `sx` as a `grid-column` rule.
 * When `span` is unset the `sx` is returned untouched, so a field outside a
 * `FieldGrid` is completely unaffected.
 */
export const withFieldSpan = (span: FieldLayoutProps['span'], sx?: SxProps<Theme>): SxProps<Theme> | undefined => {
  if (span == null) return sx
  const gridColumn = span === 'full' ? '1 / -1' : `span ${span}`
  return [{ gridColumn }, ...(Array.isArray(sx) ? (sx as SxProps<Theme>[]) : [sx])] as SxProps<Theme>
}
