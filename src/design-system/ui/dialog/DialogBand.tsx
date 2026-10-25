import { Box, styled } from '@mui/material'
import type { ReactNode } from 'react'
import { surfaceGutter } from '../theme/surface'
import { schemePalette } from '../theme/vars'

// The rule sits on the top edge, and only when something precedes it: the command
// palette's band is the paper's first child, so it needs none. The rule below the
// band belongs to `DialogScrollRegion`.
const BandRoot = styled(Box)(({ theme }) => ({
  flexShrink: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: theme.spacing(2),
  padding: `${theme.spacing(2)} ${surfaceGutter(theme)}`,
  '&:not(:first-of-type)': { borderTop: `1px solid ${schemePalette(theme).divider}` },
}))

/**
 * The padded band between a dialog's header and its scrolling body — a search
 * field, a filter form, an error alert. It keeps its height while the body
 * scrolls, and sits on the surface gutter so it lines up with the header above it
 * and the action band below.
 */
const DialogBand = ({ children }: { children?: ReactNode }) => <BandRoot>{children}</BandRoot>

export default DialogBand
