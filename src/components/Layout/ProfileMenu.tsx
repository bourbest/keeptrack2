import { Avatar, Divider, IconButton, ListItemIcon, Menu, MenuItem, Stack, Typography } from '@mui/material'
import { expireSession, useCheckSession } from '@src/api/auth-api'
import { profilePaths } from '@src/containers/Profile/profile-paths'
import { useAuth } from '@src/contexts/auth-context'
import LinkComponent from '@src/theme/LinkComponent'
import { KeyRound, LogOut, TimerOff } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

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
  const { mutate: checkSession } = useCheckSession()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)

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
        <MenuItem component={LinkComponent} href={profilePaths.password()} onClick={close}>
          <ListItemIcon>
            <KeyRound size={16} />
          </ListItemIcon>
          {t('menus.changePassword')}
        </MenuItem>
        {/* Mock only: tries the reconnection dialog. */}
        <MenuItem
          onClick={() => {
            close()
            expireSession()
            checkSession()
          }}
        >
          <ListItemIcon>
            <TimerOff size={16} />
          </ListItemIcon>
          {t('auth.expireSession')}
        </MenuItem>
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
