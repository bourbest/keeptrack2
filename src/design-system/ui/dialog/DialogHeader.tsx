import { Box, styled } from '@mui/material'
import type { LucideIcon } from 'lucide-react'
import { ReactNode } from 'react'
import type { IconTileColor } from '../components/IconTile'
import SubsectionHeader from '../components/SubsectionHeader'
import { surfaceGutter } from '../theme/surface'

interface DialogHeaderProps {
  /** Leading tile glyph. Omit for a text-only header. */
  icon?: LucideIcon
  /** Tile tint — the dialog's confirm tone resolved to a palette color. */
  iconColor?: IconTileColor
  /** Id on the title — the dialog's `aria-labelledby` target. */
  titleId?: string
  title: ReactNode
  subtitle?: ReactNode
}

// Replaces MUI's `DialogTitle`: the band around the shared `SubsectionHeader`,
// which carries card padding — the dialog band restates its own, on the same
// gutter as the content and the action band below it.
const HeaderRoot = styled(Box)(({ theme }) => ({
  flexShrink: 0,
  '& > .MuiCardHeader-root': { padding: `${theme.spacing(2)} ${surfaceGutter(theme)} ${theme.spacing(1.5)}` },
}))

/** Every dialog's title band: the icon tile plus the title and its subtitle. */
const DialogHeader = ({ icon, iconColor, titleId, title, subtitle }: DialogHeaderProps) => (
  <HeaderRoot>
    <SubsectionHeader icon={icon} color={iconColor} titleId={titleId} title={title} subtitle={subtitle} />
  </HeaderRoot>
)

export default DialogHeader
