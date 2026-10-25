import { CardHeader, Stack, styled } from '@mui/material'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import IconTile, { type IconTileColor } from './IconTile'
import { EDGED_HEADER_CLASS } from '../theme/surface'
import { Eyebrow, SubsectionSubtitle, SubsectionTitle } from '../typography'

export interface SubsectionHeaderProps {
  /** The lucide icon rendered in the tile, passed by reference — `icon={Wallet}`.
   *  Omit for a text-only header. */
  icon?: LucideIcon
  /** Tile tint. Default: `'primary'`. */
  color?: IconTileColor
  /** Optional kicker above the title — the `Eyebrow` role. */
  eyebrow?: ReactNode
  /** The heading — the `SubsectionTitle` role (`<h3>`). */
  title: ReactNode
  /** Optional supporting line under the title — the `SubsectionSubtitle` role. */
  subtitle?: ReactNode
  /** Id on the title, for a container that labels itself with `aria-labelledby`. */
  titleId?: string
  /** Optional slot at the header's right — a button, a menu, a status chip. */
  action?: ReactNode
  /**
   * Rule under the header, closing it off from what follows. For a card whose body
   * runs edge to edge — a `SelectionList`, a table — where the header would
   * otherwise float above the first row with nothing separating them. A card whose
   * body is padded content doesn't need it.
   */
  divider?: boolean
}

// The tile centers against the title + subtitle block as a whole — one rule for
// both shapes, rather than top-aligning and leaving a lone title sitting high in
// the tile. CardHeader spaces its avatar by 16px; the tile takes the 1.5 gap the
// rest of the system uses.
const Header = styled(CardHeader, { shouldForwardProp: (prop) => prop !== 'divided' })<{
  divided: boolean
}>(({ theme, divided }) => ({
  alignItems: 'center',
  '& .MuiCardHeader-avatar': { marginRight: theme.spacing(1.5) },
  // So a long title truncates inside the header instead of pushing the action out.
  '& .MuiCardHeader-content': { minWidth: 0 },
  ...(divided && { borderBottom: `1px solid ${(theme.vars ?? theme).palette.divider}` }),
}))

/**
 * A subsection's heading: a medium {@link IconTile} beside a
 * {@link SubsectionTitle} and its optional {@link SubsectionSubtitle} — the
 * `CardHeader` of a plain `Card`, and the band `DialogHeader` renders.
 *
 * Owning the combination here keeps the tile size, the gap, and the pairing of
 * title role with deck role identical everywhere, so subsections don't drift
 * apart one hand-rolled `CardHeader` at a time. The uppercase-eyebrow heading is
 * `OverlineCardHeader`; this is the tile + title + deck one.
 *
 * `divider` closes it off with a rule, for the header + `SelectionList` +
 * `ActionFooter` card, where the body starts flush against the header.
 */
const SubsectionHeader = ({
  icon,
  color,
  eyebrow,
  title,
  subtitle,
  titleId,
  action,
  divider = false,
}: SubsectionHeaderProps) => (
  <Header
    divided={divider}
    className={divider ? EDGED_HEADER_CLASS : undefined}
    disableTypography
    avatar={icon && <IconTile icon={icon} color={color} />}
    title={
      eyebrow != null ? (
        <Stack spacing={0.25}>
          <Eyebrow>{eyebrow}</Eyebrow>
          <SubsectionTitle id={titleId}>{title}</SubsectionTitle>
        </Stack>
      ) : (
        <SubsectionTitle id={titleId}>{title}</SubsectionTitle>
      )
    }
    subheader={subtitle != null ? <SubsectionSubtitle>{subtitle}</SubsectionSubtitle> : undefined}
    action={action}
  />
)

SubsectionHeader.displayName = 'SubsectionHeader'

export default SubsectionHeader
