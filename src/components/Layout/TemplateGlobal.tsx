import {
  AppBar,
  Box,
  Drawer,
  IconButton,
  Link,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material'
import { Menu as MenuIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Link as RouterLink, Outlet, useLocation } from 'react-router-dom'
import LanguagePicker from './LanguagePicker'
import ProfileMenu from './ProfileMenu'
import ThemeModePicker from './ThemeModePicker'
import useNavSections from './useNavSections'
import Wordmark from './Wordmark'

const DRAWER_WIDTH = 240

/** The authenticated chrome: app bar, navigation drawer (opened from the bar) and the page. */
const TemplateGlobal = () => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const sections = useNavSections()
  const { pathname } = useLocation()

  const navigation = (
    <Stack sx={{ height: '100%' }}>
      <Toolbar />
      <Box sx={{ flex: 1, overflowY: 'auto', px: 1, py: 1 }}>
        {sections.map((section, index) => (
          <List
            key={section.title ?? index}
            dense
            subheader={section.title && <ListSubheader disableSticky>{section.title}</ListSubheader>}
          >
            {section.items.map(({ to, label, icon: Icon }) => (
              <ListItemButton
                key={to}
                component={NavLink}
                to={to}
                selected={to === '/' ? pathname === '/' : pathname.startsWith(to)}
                onClick={() => setOpen(false)}
              >
                <ListItemIcon sx={{ minWidth: 34 }}>
                  <Icon size={18} />
                </ListItemIcon>
                <ListItemText primary={label} />
              </ListItemButton>
            ))}
          </List>
        ))}
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ p: 2 }}>
        {t('common.version', { version: __APP_VERSION__ })}
      </Typography>
    </Stack>
  )

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <AppBar position="fixed">
        <Toolbar sx={{ gap: 1 }}>
          <IconButton
            edge="start"
            color="inherit"
            aria-label={t('common.openNavigation')}
            onClick={() => setOpen((value) => !value)}
          >
            <MenuIcon size={20} />
          </IconButton>
          <Link component={RouterLink} to="/" underline="none" aria-label={t('menus.appTitle')}>
            <Wordmark />
          </Link>
          <Box sx={{ flex: 1 }} />
          <LanguagePicker />
          <ThemeModePicker />
          <ProfileMenu />
        </Toolbar>
      </AppBar>
      {/* Below the app bar (but above the page) so the bar stays visible and its button closes the drawer. */}
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        sx={(theme) => ({ zIndex: theme.zIndex.appBar - 1, '& .MuiDrawer-paper': { width: DRAWER_WIDTH } })}
      >
        {navigation}
      </Drawer>
      <Box component="main">
        <Toolbar />
        <Outlet />
      </Box>
    </Box>
  )
}

export default TemplateGlobal
