import { ActionMenuItem } from '../components/ActionMenuItem'
import { Divider, IconButton, ListItemIcon, ListItemText, Menu, Stack, styled, Tooltip } from '@mui/material'
import { ChevronDown, LogOut, User, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import InitialsAvatar from '../components/InitialsAvatar'
import { useMenu } from '../menu'
import { ICON_SIZES } from '../theme/iconSizes'
import { schemePalette } from '../theme/vars'
import { Caption, StrongValue } from '../typography'
import { useAppUser, useLogout } from '../user'

// The avatar pill trigger — sizes to its content (avatar + chevron). Hover/active
// come from the theme's MuiIconButton styling; `color="inherit"` keeps it on the
// AppBar. It must opt out of the theme's square icon-button sizing:
// `MuiIconButton.sizeMedium` clamps every default IconButton to a fixed square and
// forces its glyph size, which otherwise collapses this pill into a plain round
// icon button (no width for the chevron). `&&` outweighs that override regardless
// of stylesheet insertion order.
const ProfilePill = styled(IconButton)(({ theme }) => ({
  marginLeft: theme.spacing(0.5),
  paddingInline: theme.spacing(0.75),
  gap: theme.spacing(0.5),
  borderRadius: 999,
  '&&': { width: 'auto', height: 'auto' },
  '&& .lucide': { width: ICON_SIZES.xs, height: ICON_SIZES.xs },
}))

// The trigger avatar's ring + lift. In light, `background.paper` (white) reads on
// the navy app bar; in dark it's a dark slate that vanishes against the navy
// chrome, so the ring switches to a translucent white (≈ the mockup's
// `dark:ring-white/30`) that reads as a grey ring on the dark bar.
const PillAvatar = styled(InitialsAvatar)(({ theme }) => ({
  border: `2px solid ${schemePalette(theme).background.paper}`,
  boxShadow: theme.shadows[2],
  ...theme.applyStyles('dark', { borderColor: 'rgba(255, 255, 255, 0.3)' }),
}))

// Menu header row: avatar + (name / email) column.
const MenuHeader = styled(Stack)(({ theme }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: theme.spacing(1.5),
  padding: theme.spacing(1.5, 2),
}))

// The name/email column — min-width:0 lets the long name/email truncate.
const HeaderIdentity = styled(Stack)({ minWidth: 0 })

/** A single action in the profile menu (above Logout). */
export interface ProfileMenuAction {
  /** Item label — a localized string. */
  label: string
  /** Click handler; the menu closes before it runs. */
  onClick: () => void
  /** Optional leading icon component, e.g. `User` (not an element). */
  icon?: LucideIcon
}

export interface ProfileMenuProps {
  /**
   * Built-in 'Profile' item. When set, it renders **first** (localized 'Profile'
   * label + person icon) calling this handler. Omit to show no Profile item.
   */
  onProfileAction?: () => void
  /** Extra app-specific items, rendered after the Profile item, above Logout. */
  menuItems?: ProfileMenuAction[]
}

/**
 * The AppBar's profile area: avatar button + dropdown menu. Reads identity and
 * the logout handler from `UserProvider` (so it owns the user dependency, not
 * the AppBar). The user is guaranteed present — `UserProvider` gates on it.
 */
const ProfileMenu = ({ onProfileAction, menuItems }: ProfileMenuProps) => {
  const { t } = useTranslation('global')
  const [buttonProps, menuProps, closeMenu] = useMenu()
  const user = useAppUser()
  const logout = useLogout()

  // The built-in Profile item (when set) always leads, then the app's items.
  const items = useMemo<ProfileMenuAction[]>(
    () => [
      ...(onProfileAction ? [{ label: t('profile'), icon: User, onClick: onProfileAction }] : []),
      ...(menuItems ?? []),
    ],
    [onProfileAction, menuItems, t],
  )

  return (
    <>
      <Tooltip title={user.name}>
        <ProfilePill {...buttonProps} color="inherit">
          <PillAvatar firstName={user.firstName} lastName={user.lastName} />
          <Icon
            icon={ChevronDown}
            size="xs"
            style={{ transition: 'transform 0.2s', transform: menuProps.open ? 'rotate(180deg)' : undefined }}
          />
        </ProfilePill>
      </Tooltip>

      <Menu
        {...menuProps}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {/* Header: avatar (initials) on the left, name + email on the right. */}
        <MenuHeader>
          <InitialsAvatar firstName={user.firstName} lastName={user.lastName} />
          <HeaderIdentity>
            <StrongValue noWrap>{user.name}</StrongValue>
            <Caption noWrap>{user.email}</Caption>
          </HeaderIdentity>
        </MenuHeader>
        <Divider />

        {items.map((action, i) => {
          return (
            <ActionMenuItem
              key={i}
              onClick={() => {
                closeMenu()
                action.onClick()
              }}
            >
              {action.icon && (
                <ListItemIcon>
                  <Icon icon={action.icon} size="sm" />
                </ListItemIcon>
              )}
              <ListItemText>{action.label}</ListItemText>
            </ActionMenuItem>
          )
        })}

        {/* Logout sits in its own footer section, divided from the items above
            (skip the extra rule when there are no items — the header divider
            already separates it). */}
        {items.length > 0 && <Divider />}
        <ActionMenuItem
          onClick={() => {
            closeMenu()
            logout()
          }}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon sx={{ color: 'inherit' }}>
            <Icon icon={LogOut} size="sm" />
          </ListItemIcon>
          <ListItemText>{t('logout')}</ListItemText>
        </ActionMenuItem>
      </Menu>
    </>
  )
}

export default ProfileMenu
