import { Avatar, Divider, IconButton, ListItemIcon, Menu, MenuItem, Stack, Typography } from '@mui/material'
import { useExpireMockSession, useResetMockData } from '@src/api/auth-api'
import { isMockApi } from '@src/api/mock-mode'
import { profilePaths } from '@src/containers/Profile/profile-paths'
import { useAuth } from '@src/contexts/auth-context'
import { useFromHere } from '@src/hooks/useBackPath'
import LinkComponent from '@src/theme/LinkComponent'
import { DatabaseBackup, KeyRound, LogOut, TimerOff } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')

const ProfileMenu = () => {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const { mutate: expireMockSession } = useExpireMockSession()
  const { mutate: resetMockData } = useResetMockData()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const location = useLocation()
  const fromHere = useFromHere()

  if (!user) return null

  const close = () => setAnchor(null)

  return (
    <>
      <IconButton aria-label={t('common.openProfile')} onClick={(event) => setAnchor(event.currentTarget)}>
        <Avatar sx={{ width: 30, height: 30, fontSize: 13, fontWeight: 600, bgcolor: 'secondary.main' }}>
          {initials(user.name)}
        </Avatar>
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Stack sx={{ px: 2, py: 1, minWidth: 220 }}>
          <Typography variant="subtitle1">{user.name}</Typography>
          <Typography variant="body2" color="text.secondary">
            {user.username}
          </Typography>
        </Stack>
        <Divider />
        {/* MenuItem renders an <li>: MUI only swaps in the theme's LinkComponent for a <button>. */}
        {/* Back to this page after the change; from the password page itself, keep where it goes back to. */}
        <MenuItem
          component={LinkComponent}
          href={profilePaths.password()}
          state={location.pathname === profilePaths.password() ? location.state : fromHere}
          onClick={close}
        >
          <ListItemIcon>
            <KeyRound size={16} />
          </ListItemIcon>
          {t('menus.changePassword')}
        </MenuItem>
        {/* Mock only: tries the reconnection dialog. */}
        {isMockApi && (
          <MenuItem
            onClick={() => {
              close()
              expireMockSession()
            }}
          >
            <ListItemIcon>
              <TimerOff size={16} />
            </ListItemIcon>
            {t('auth.expireSession')}
          </MenuItem>
        )}
        {isMockApi && (
          <MenuItem
            onClick={() => {
              close()
              resetMockData()
            }}
          >
            <ListItemIcon>
              <DatabaseBackup size={16} />
            </ListItemIcon>
            {t('auth.resetMockData')}
          </MenuItem>
        )}
        <MenuItem onClick={logout}>
          <ListItemIcon>
            <LogOut size={16} />
          </ListItemIcon>
          {t('common.logout')}
        </MenuItem>
      </Menu>
    </>
  )
}

export default ProfileMenu
