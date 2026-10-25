import { AppBar, Box, Divider, Stack, Toolbar } from '@mui/material'
import type { ReactNode } from 'react'
import LanguagePicker from '../theme/LanguagePicker'
import ThemeModePicker from '../theme/ThemeModePicker'
import { APPBAR_HEIGHT } from './constants'
import LogoLink from './LogoLink'
import ProfileMenu, { type ProfileMenuProps } from './ProfileMenu'
import SidebarTrigger from './SidebarTrigger'

export interface DashboardAppBarProps {
  /** Brand element at the AppBar's left. Wrapped in a link back to `/`. */
  logo: ReactNode
  /**
   * The profile menu: an optional built-in Profile item (`onProfileAction`) plus
   * app-specific `menuItems`. The Profile item, when set, always renders first;
   * both sit above the user identity's divider and Logout.
   */
  onProfile?: ProfileMenuProps
  /**
   * Optional free-form slot at the AppBar's right — any text or node (a phone
   * line, env badge, support email, anything). When set, it renders with a
   * leading vertical divider; omitted entirely otherwise.
   */
  endSlot?: ReactNode
}

const DashboardAppBar = ({ logo, onProfile, endSlot }: DashboardAppBarProps) => (
  <AppBar position="static">
    {/* Static height via `style` (avoids the emotion round-trip). Horizontal
        padding (the mockup header gutters) comes from the MuiToolbar theme override. */}
    <Toolbar style={{ minHeight: APPBAR_HEIGHT, height: APPBAR_HEIGHT }}>
      {/* Burger — renders only on mobile inside a SidebarProvider. */}
      <SidebarTrigger edge="start" sx={{ mr: 1 }} />
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <LogoLink href="/">{logo}</LogoLink>
      </Box>

      <Stack direction="row" alignItems="center" spacing={0.5}>
        {endSlot && (
          <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center' }}>
            <Stack direction="row" gap={1} alignItems="center" sx={{ px: 1 }}>
              {endSlot}
            </Stack>
            <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
          </Box>
        )}

        <LanguagePicker />
        <ThemeModePicker />
        <ProfileMenu onProfileAction={onProfile?.onProfileAction} menuItems={onProfile?.menuItems} />
      </Stack>
    </Toolbar>
  </AppBar>
)

export default DashboardAppBar
