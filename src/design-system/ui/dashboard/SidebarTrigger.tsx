import { IconButton, type IconButtonProps } from '@mui/material'
import { Menu } from 'lucide-react'
import Icon from '../components/Icon'
import { useTranslation } from 'react-i18next'
import { useSidebar } from './SidebarContext'

/**
 * Burger button that opens the sidebar's overlay drawer. Renders only when the
 * nav is presenting as an overlay — below `md` in `permanent` mode, at every
 * width in `drawer` mode, never when `disabled`. Must live inside a
 * SidebarProvider. Place it wherever your header lives — inside DashboardAppBar,
 * or floating for a sidebar-only app.
 */
const SidebarTrigger = (props: IconButtonProps) => {
  const { t } = useTranslation('global')
  const sidebar = useSidebar()
  if (!sidebar.overlay) return null
  return (
    <IconButton color="inherit" aria-label={t('openNavigation')} onClick={sidebar.toggleDrawer} {...props}>
      <Icon icon={Menu} />
    </IconButton>
  )
}

export default SidebarTrigger
