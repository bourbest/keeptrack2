import { Box, styled, type SxProps, type Theme } from '@mui/material'
import type { ReactNode } from 'react'
import { schemePalette } from '../theme/vars'

/**
 * The paper of a dialog whose body scrolls: a column with a capped height, so the
 * dialog stops growing with its content and the body gets whatever the header and
 * the action band leave over. Goes on the `<Dialog>` paper slot; `DialogScrollRegion`
 * is the other half.
 */
export const scrollingPaperSx = {
  display: 'flex',
  flexDirection: 'column',
  maxHeight: { xs: '90vh', sm: '75vh' },
} satisfies SxProps<Theme>

// The rule on the top edge is the rule under whatever sits above — the header, or
// a `DialogBand`. That is why a band carries none on its bottom: two adjacent 1px
// lines read as one 2px seam (the same reason `MuiDialogContent` drops the
// `dividers` bottom rule).
const RegionRoot = styled(Box)(({ theme }) => ({
  flex: 1,
  minHeight: 0,
  overflow: 'auto',
  borderTop: `1px solid ${schemePalette(theme).divider}`,
}))

/**
 * A dialog body that scrolls on its own, edge to edge: no padding, so rows run to
 * the dialog's edges, and the dialog's only scroll container, so nothing nests a
 * second one inside an already-scrolling pane. Pair it with `scrollingPaperSx`,
 * which is what leaves it a height to fill.
 */
const DialogScrollRegion = ({ children }: { children?: ReactNode }) => (
  <RegionRoot>{children}</RegionRoot>
)

export default DialogScrollRegion
