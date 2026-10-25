import type { CSSObject, Theme } from '@mui/material'
import { schemePalette } from './vars'

/**
 * The horizontal gutter of a surface — a card, a dialog. Every band that sits on
 * one restates it, so the header's title, the content, and the footer's buttons
 * land on the same left and right edges — the same step `MuiContainer` gives the
 * page, so a card's content lines up with the page's own gutter.
 */
export const surfaceGutter = (theme: Theme) => theme.spacing(3)

/**
 * Marks a card header that paints its own lower edge — a rule or a fill. A plain
 * header's bottom padding is the whole gap to the content, so the content drops its
 * top padding after one; after an edge that padding sits above the line, and the
 * content keeps its gutter.
 */
export const EDGED_HEADER_CLASS = 'DsCardHeader-edged'

/**
 * The recessed band a surface closes on: a sunken fill, the rule that separates
 * it from the content above, and the surface gutter.
 *
 * Defined once so its two consumers — `ActionFooter` (which paints it on a card)
 * and the `MuiDialogActions` override (which paints it on a raw `<Dialog>`) —
 * cannot drift apart.
 */
export const actionBandStyles = (theme: Theme): CSSObject => ({
  backgroundColor: schemePalette(theme).background.sunken,
  borderTop: `1px solid ${schemePalette(theme).divider}`,
  padding: `${theme.spacing(2)} ${surfaceGutter(theme)}`,
})
