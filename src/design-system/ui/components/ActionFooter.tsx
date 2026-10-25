import { Box, CardActions, styled } from '@mui/material'
import { ReactNode } from 'react'
import { actionBandStyles } from '../theme/surface'

export interface ActionFooterProps {
  /** Far-left, detached slot — a sub-action, a selection count, a keyboard hint. */
  leading?: ReactNode
  /** The right-anchored action cluster, in reading order. */
  children?: ReactNode
}

// Built on `CardActions` — the element a Card's action row is supposed to be, so
// the band inherits its semantics and lands on the same gutter as `CardContent`.
// `disableSpacing` drops the sibling margin rule; the cluster below uses `gap`.
const FooterRoot = styled(CardActions)(({ theme }) => ({
  ...actionBandStyles(theme),
  flex: '0 0 auto',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacing(1),
}))

const RightCluster = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: theme.spacing(1),
}))

/**
 * The recessed band a surface closes on. Renders as the last child of a `Card`
 * (after `CardContent`) or of a dialog, so a card and a dialog end the same way.
 *
 * The band is the shared part; the cancel/confirm vocabulary is not — that is
 * `DialogFooter`, which composes inside this.
 */
const ActionFooter = ({ leading, children }: ActionFooterProps) => (
  <FooterRoot disableSpacing>
    <Box>{leading}</Box>
    <RightCluster>{children}</RightCluster>
  </FooterRoot>
)

ActionFooter.displayName = 'ActionFooter'

export default ActionFooter
