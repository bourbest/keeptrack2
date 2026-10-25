import { Badge } from '@mui/material'
import { memo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionMenu, type ActionItem } from '../../components/ActionMenu'
import Icon from '../../components/Icon'
import TooltipIconButton from '../../components/TooltipIconButton'
import { ActionCellInner } from '../styled'
import type { ColumnDefByType, RowAction } from '../types'

export interface ActionsCellProps<TRow> {
  row: TRow
  column: ColumnDefByType<TRow>['action']
  /** When true, collapse the actions into an overflow menu. */
  collapsed: boolean
  /** When true (selection enabled), the action zone swallows clicks so they don't toggle the row. */
  selectable: boolean
}

/**
 * Renders the grid's per-row `RowAction<TRow>` declarations as icon controls.
 * `hidden(row)` actions are dropped. Interactive actions (`onClick` / `href`)
 * render as `TooltipIconButton`s inline, or, when `collapsed`, an overflow "⋮"
 * `ActionMenu`. Passive indicators (neither `onClick` nor `href`) are always
 * rendered inline as a non-interactive tooltip'd icon — they can't be menu
 * items. `tooltip(row)` supplies rich tooltip content (falling back to `label`)
 * and `badge(row)` adds a dot/count.
 */
const ActionsCellImpl = <TRow,>({ row, column, collapsed, selectable }: ActionsCellProps<TRow>) => {
  const { t } = useTranslation('global')

  const visible = column.actions.filter((a) => !a.hidden?.(row))
  const interactive = visible.filter((a) => a.onClick != null || a.href != null)
  const passive = visible.filter((a) => a.onClick == null && a.href == null)

  const withBadge = (a: RowAction<TRow>): ReactNode => {
    const badge = a.badge?.(row)
    const glyph = <Icon icon={a.icon} />
    if (badge == null) return glyph
    return (
      <Badge color="error" variant={badge === 'dot' ? 'dot' : 'standard'} badgeContent={badge === 'dot' ? undefined : badge}>
        {glyph}
      </Badge>
    )
  }

  const renderInline = (a: RowAction<TRow>, key: number) => {
    const title = a.tooltip?.(row) ?? a.label
    const color = a.palette?.(row) as ActionItem['color']
    const disabled = a.disabled?.(row) ?? false
    if (a.href) {
      return (
        <TooltipIconButton
          key={key}
          title={title}
          aria-label={a.label}
          size="small"
          disabled={disabled}
          color={color}
          href={a.href(row)}
          target={a.target}
          rel={a.target === '_blank' ? 'noopener noreferrer' : undefined}
        >
          {withBadge(a)}
        </TooltipIconButton>
      )
    }
    if (a.onClick) {
      const onClick = a.onClick
      return (
        <TooltipIconButton
          key={key}
          title={title}
          aria-label={a.label}
          size="small"
          disabled={disabled}
          color={color}
          onClick={() => onClick(row)}
        >
          {withBadge(a)}
        </TooltipIconButton>
      )
    }
    // Passive indicator: a tooltip'd icon rendered as a <span> (no button
    // semantics, no ripple) since it has no action.
    return (
      <TooltipIconButton
        key={key}
        title={title}
        aria-label={a.label}
        size="small"
        color={color}
        component="span"
        disableRipple
      >
        {withBadge(a)}
      </TooltipIconButton>
    )
  }

  const menuItems: ActionItem[] = interactive.flatMap((a): ActionItem[] => {
    const base = {
      icon: a.icon,
      label: a.label,
      disabled: a.disabled?.(row) ?? false,
      color: a.palette?.(row) as ActionItem['color'],
    }
    if (a.href) return [{ ...base, href: a.href(row), target: a.target }]
    if (a.onClick) {
      const onClick = a.onClick
      return [{ ...base, onClick: () => onClick(row) }]
    }
    return []
  })

  return (
    // The whole action zone swallows clicks when selection is on: a per-button
    // handler misses a disabled button (MUI kills its pointer-events, so the
    // click lands on the tooltip's wrapper span), a passive indicator, and the
    // overflow menu's backdrop — which is portalled to `body` but still bubbles
    // up the React tree into the row.
    <ActionCellInner onClick={selectable ? (e) => e.stopPropagation() : undefined}>
      {passive.map((a, i) => renderInline(a, i))}
      {collapsed
        ? menuItems.length > 0 && <ActionMenu actions={menuItems} label={t('dataGrid.openActions')} size="small" />
        : interactive.map((a, i) => renderInline(a, passive.length + i))}
    </ActionCellInner>
  )
}

export const ActionsCell = memo(ActionsCellImpl) as typeof ActionsCellImpl
