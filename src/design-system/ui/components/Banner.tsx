import { Alert, AlertTitle, styled, type AlertColor, type AlertProps } from '@mui/material'
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import { forwardRef, type ReactNode } from 'react'
import type { StatusColor } from '../theme/vars'
import Icon from './Icon'

// Default glyph per severity — lucide, rendered through the <Icon> wrapper so the
// banner stays in the design-system icon language (not MUI's default SVGs).
const SEVERITY_ICON: Record<AlertColor, LucideIcon> = {
  success: CircleCheck,
  info: Info,
  warning: TriangleAlert,
  error: CircleAlert,
}

const isSeverity = (color: StatusColor): color is AlertColor => color in SEVERITY_ICON

export interface BannerProps extends Omit<AlertProps, 'variant' | 'color' | 'severity' | 'title' | 'icon'> {
  /**
   * Color + (for the four severities) default icon. Any {@link StatusColor}: the
   * four severities each get a default icon, the extra soft colors none. Default: `'info'`.
   */
  severity?: StatusColor
  /** Optional bold heading above the message (renders an `AlertTitle`). */
  title?: ReactNode
  /** Override the leading icon with a lucide icon, or pass `false` to hide it. */
  icon?: LucideIcon | false
}

/**
 * An inline status banner — the design system's only public alert surface. Wraps
 * MUI `Alert` locked to the soft (chip-like) `standard` look: `variant` is
 * intentionally omitted so every banner stays on the themed palette. `severity`
 * takes any status color (the four severities + `primary`/`secondary`/`purple`/
 * `blue`/`teal`); the four severities get a default lucide icon, the rest none
 * unless you pass `icon`. Raw `Alert`/`AlertTitle` are lint-banned; pass a heading
 * via `title` instead.
 *
 * @example
 * <Banner severity="success" title="Application funded">
 *   The deal has been funded.
 * </Banner>
 */
// Icon-vs-content vertical alignment lives in the styled layer (not inline `sx`):
// a real title+body banner is multi-line, so the icon sits at the top beside the
// title; anything single-line centers the icon. A title-only banner also drops
// AlertTitle's body-gap margins, which would otherwise push the single line off the
// icon's center. A caller's own `sx` still composes on top via `...props`.
const BannerAlert = styled(Alert, {
  shouldForwardProp: (prop) => prop !== 'multiLine',
})<{ multiLine: boolean }>(({ multiLine }) => ({
  alignItems: multiLine ? 'flex-start' : 'center',
  ...(multiLine ? {} : { '& .MuiAlertTitle-root': { marginTop: 0, marginBottom: 0 } }),
}))

const Banner = forwardRef<HTMLDivElement, BannerProps>(
  ({ severity = 'info', title, icon, children, ...props }, ref) => {
    const severityColor = isSeverity(severity)
    // The four severities drive Alert's own `severity` (color + role); the extra
    // colors ride the `color` prop (styled via theme `variants`).
    const colorProps = severityColor ? { severity } : ({ color: severity } as const)
    const resolvedIcon =
      icon === false || (icon == null && !severityColor) ? (
        false
      ) : (
        <Icon icon={icon ?? SEVERITY_ICON[severity as AlertColor]} size="sm" />
      )
    // Multi-line only with BOTH a title and real body content.
    const hasBody = children != null && children !== '' && children !== false
    const isMultiLine = title != null && hasBody
    return (
      <BannerAlert ref={ref} multiLine={isMultiLine} {...colorProps} icon={resolvedIcon} {...props}>
        {title && <AlertTitle>{title}</AlertTitle>}
        {children}
      </BannerAlert>
    )
  },
)

Banner.displayName = 'Banner'

export default Banner
