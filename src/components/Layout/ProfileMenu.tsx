import { Avatar, Divider, IconButton, ListItemIcon, Menu, MenuItem, Stack, Typography } from '@mui/material'
import { useAuth } from '@src/contexts/auth-context'
import { LogOut } from 'lucide-react'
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
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)

  if (!user) return null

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
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Stack sx={{ px: 2, py: 1, minWidth: 220 }}>
          <Typography variant="subtitle1">{user.name}</Typography>
          <Typography variant="body2" color="text.secondary">
            {user.email}
          </Typography>
        </Stack>
        <Divider />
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
