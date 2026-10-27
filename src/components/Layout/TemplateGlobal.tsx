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
import { dashboardPaths } from '@src/containers/Dashboard/dashboard-paths'
import { Menu as MenuIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation } from 'react-router'
import LanguagePicker from './LanguagePicker'
import ProfileMenu from './ProfileMenu'
import ThemeModePicker from './ThemeModePicker'
import { useNavSections } from './TemplateGlobal-hooks'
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
        {sections.map((section) => (
          <List
            key={section.id}
            dense
            aria-labelledby={section.title && `nav-section-${section.id}`}
            subheader={
              section.title && (
                <ListSubheader id={`nav-section-${section.id}`} disableSticky>
                  {section.title}
                </ListSubheader>
              )
            }
          >
            {section.items.map(({ id, to, label, icon: Icon }) => {
              const selected = to === dashboardPaths.home() ? pathname === to : pathname.startsWith(to)
              return (
                <ListItemButton
                  key={id ?? to}
                  href={to}
                  selected={selected}
                  aria-current={selected ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                >
                  <ListItemIcon sx={{ minWidth: 34 }}>
                    <Icon />
                  </ListItemIcon>
                  <ListItemText primary={label} />
                </ListItemButton>
              )
            })}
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
      <AppBar position="fixed" sx={{ displayPrint: 'none' }}>
        <Toolbar sx={{ gap: 1 }}>
          <IconButton
            edge="start"
            color="inherit"
            aria-label={t('common.openNavigation')}
            onClick={() => setOpen((value) => !value)}
          >
            <MenuIcon size={20} />
          </IconButton>
          <Link href={dashboardPaths.home()} underline="none" aria-label={t('menus.appTitle')}>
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
        sx={(theme) => ({
          zIndex: theme.zIndex.appBar - 1,
          displayPrint: 'none',
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH },
        })}
      >
        {navigation}
      </Drawer>
      {/* Printed: the page alone. */}
      <Box component="main">
        <Toolbar sx={{ displayPrint: 'none' }} />
        <Outlet />
      </Box>
    </Box>
  )
}

export default TemplateGlobal
