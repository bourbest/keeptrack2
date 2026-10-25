import type { IconButtonProps } from '@mui/material'
import { ListItemIcon, ListItemText, Menu } from '@mui/material'
import type { SxProps, Theme } from '@mui/material/styles'
import { MoreVertical, type LucideIcon } from 'lucide-react'
import type { HTMLAttributeAnchorTarget, MouseEvent } from 'react'
import { useMenu } from '../menu'
import Icon from './Icon'
import { LinkMenuItem } from './LinkMenuItem'
import { ActionMenuItem } from './ActionMenuItem'
import TooltipIconButton from './TooltipIconButton'

/** Behavior of a single menu entry — `href` XOR `onClick`, same shape as `Action`. */
type ActionItemBehavior =
  | { onClick: (event: MouseEvent<HTMLElement>) => void }
  | { href: string; target?: HTMLAttributeAnchorTarget }

export type ActionItem = {
  /** Lucide icon (pass the component, e.g. `Pencil` — not an element). Rendered through the `<Icon>` wrapper, so size/color stay on the design-system scale. Same convention as `ActionList`'s `Action.icon`. */
  icon: LucideIcon
  /** Visible menu-item label. */
  label: string
  disabled?: boolean
  /** Theme palette color (e.g. `'error'`) tinting the icon + text. */
  color?: IconButtonProps['color']
} & ActionItemBehavior

export interface ActionMenuProps {
  /** The actions to list. */
  actions: ActionItem[]
  /** aria-label + tooltip for the "⋮" trigger. */
  label: string
  /** Stop click propagation (e.g. when rendered inside a clickable row). */
  stopPropagation?: boolean
  /** Size of the "⋮" trigger button. Default: `'medium'`. */
  size?: 'small' | 'medium' | 'large'
  /** Styling escape hatch applied to the "⋮" trigger. */
  sx?: SxProps<Theme>
}

/**
 * Overflow "⋮" menu of actions, driven by `useMenu`. Reusable on its own; both
 * the standalone `ActionList` (its collapsed tier) and the DataGrid's action
 * cell render it. Entries support `href` (via `LinkMenuItem`, routed through the
 * theme `LinkComponent`) as well as `onClick`.
 */
export const ActionMenu = ({ actions, label, stopPropagation, size = 'medium', sx }: ActionMenuProps) => {
  const [buttonProps, menuProps, closeMenu] = useMenu()
  const { onClick: openMenu, ...triggerProps } = buttonProps
  const stop = (e: MouseEvent) => {
    if (stopPropagation) e.stopPropagation()
  }
  return (
    <>
      <TooltipIconButton
        {...triggerProps}
        title={label}
        aria-label={label}
        size={size}
        sx={sx}
        onClick={(e) => {
          stop(e)
          openMenu(e)
        }}
      >
        <Icon icon={MoreVertical} />
      </TooltipIconButton>
      <Menu {...menuProps}>
        {actions.map((action, i) => {
          const tint = action.color ? { color: `${action.color}.main` } : undefined
          const content = (
            <>
              <ListItemIcon sx={tint}>
                <Icon icon={action.icon} />
              </ListItemIcon>
              <ListItemText>{action.label}</ListItemText>
            </>
          )
          // `href` items use `LinkMenuItem`: in-app paths route client-side via the
          // theme `LinkComponent`, external / new-tab hrefs render a plain anchor
          // (with `rel` handled there). The menu closes on activation; navigation
          // proceeds (no preventDefault). `onClick` items run their handler after.
          if ('href' in action) {
            return (
              <LinkMenuItem
                key={i}
                href={action.href}
                target={action.target}
                disabled={action.disabled}
                onClick={(e) => {
                  stop(e)
                  closeMenu()
                }}
                sx={tint}
              >
                {content}
              </LinkMenuItem>
            )
          }
          return (
            <ActionMenuItem
              key={i}
              disabled={action.disabled}
              onClick={(e) => {
                stop(e)
                closeMenu()
                action.onClick(e)
              }}
              sx={tint}
            >
              {content}
            </ActionMenuItem>
          )
        })}
      </Menu>
    </>
  )
}
