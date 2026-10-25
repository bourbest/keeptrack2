import { Card, CardContent, CardHeader, Divider, Stack, styled } from '@mui/material'
import { CardGrid } from '../card-grid'
import type { LucideIcon } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { accentColor } from '../theme/vars'
import { FieldSectionTitle, HelperText, SubsectionSubtitle } from '../typography'
import Help from './Help'
import Icon from './Icon'

export interface FieldsetCardProps {
  /** Optional lucide icon shown before the title, in the accent (primary) color. */
  icon?: LucideIcon
  /** Card heading → the `FieldSectionTitle` role (the uppercase eyebrow), used
   *  as-is so every fieldset header reads identically. Optional: omit it (with no
   *  icon/action/subtitle) to render a headerless card — just the bordered surface
   *  around the content. */
  title?: string
  /** Optional help text shown as a `(?)` tooltip affordance beside the title —
   *  for a short clarification that doesn't belong in the always-visible header. */
  tooltip?: string
  /** Optional actions rendered at the header's right, opposite the title (a
   *  button, a menu, a status chip) — like MUI CardHeader's `action`. */
  action?: ReactNode
  /** Optional supporting line under the title, rendered with the `SubsectionSubtitle` role. */
  subtitle?: string
  /** Card content — typically the set of form fields this fieldset groups. */
  children: ReactNode
  /** Optional footer text under the content, below a divider. Rendered with the
   *  `HelperText` role so footer copy reads consistently across fieldsets. */
  footer?: string
}

// The surface (border, radius, shadow, padding) is owned entirely by the theme's
// MuiCard / MuiCardContent overrides — nothing to configure per use. The only
// thing we add is a focus cue: recolor the (always-present) card border while a
// field inside is focused, so the active fieldset stands out. The accent comes
// from the theme palette — the same source the other accent-bordered components
// use — so it follows light/dark.
const Root = styled(Card)(({ theme }) => ({
  transition: theme.transitions.create('border-color'),
  // Focus cue in the brand splash accent ("baby blue"), which is one palette token
  // resolved per scheme rather than a rule that branches on it.
  '&:focus-within': { borderColor: accentColor(theme).main },
}))

/**
 * A bordered card that groups a set of related form fields under an uppercase
 * eyebrow title — the form-building counterpart to the Document family's
 * `SummaryCard`. Supports an optional accent icon, a help tooltip beside the
 * title, an action slot on the header's right, a supporting subtitle, and an
 * optional footer below the content. The consumer supplies only the title and
 * the fields; everything else (surface, spacing, typography roles, focus cue) is
 * owned here so every fieldset on every screen looks and behaves identically.
 */
const FieldsetCard = ({ icon, title, tooltip, action, subtitle, children, footer }: FieldsetCardProps) => {
  // Tie the group to its heading for screen readers: `role="group"` +
  // `aria-labelledby` pointing at the title's generated id (only when titled).
  const titleId = useId()

  // The header is optional: with no title/icon/tooltip/action/subtitle the card
  // is just its bordered surface around the content (e.g. a search + filters
  // panel with no eyebrow).
  const hasHeader = Boolean(icon || title || tooltip || action || subtitle)

  return (
    <Root role="group" aria-labelledby={title ? titleId : undefined}>
      {/* MUI CardHeader owns the header layout: avatar (accent icon), title (the
          eyebrow + optional tooltip), subheader (the subtitle), and a right-aligned
          action slot. `disableTypography` keeps our roles from being re-wrapped. */}
      {hasHeader && (
        <CardGrid.Header>
          <CardHeader
            disableTypography
            avatar={icon && <Icon icon={icon} size="sm" color="primary" />}
            title={
              title || tooltip ? (
                <Stack direction="row" spacing={0.5} alignItems="center">
                  {title && <FieldSectionTitle id={titleId}>{title}</FieldSectionTitle>}
                  {tooltip && <Help title={tooltip} />}
                </Stack>
              ) : undefined
            }
            subheader={subtitle != null ? <SubsectionSubtitle>{subtitle}</SubsectionSubtitle> : undefined}
            action={action}
          />
        </CardGrid.Header>
      )}
      <CardGrid.Content>
        <CardContent>
          {children}
          {/* A divider fences an optional footer off from the fields above. */}
          {footer != null && (
            <>
              <Divider sx={{ my: 2 }} />
              <HelperText>{footer}</HelperText>
            </>
          )}
        </CardContent>
      </CardGrid.Content>
    </Root>
  )
}

FieldsetCard.displayName = 'FieldsetCard'

export default FieldsetCard
