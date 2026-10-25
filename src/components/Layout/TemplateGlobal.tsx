import { DashboardLayout } from '@ds/ui'
import { Box } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router-dom'
import useNavSections from './useNavSections'

// Wordmark = logo, not a typography role nor themed text: fixed brand colors on the fixed navy chrome, untranslated.
// Poppins 800 comes from the @font-face in index.html (shared with the boot splash). "Keep" is white instead of the
// brand blue (#123F63), which would vanish on the navy AppBar.
/* eslint-disable @ds/ui/no-raw-typography-style, @ds/ui/no-hardcoded-color */
const Wordmark = () => (
  <Box component="span" sx={{ font: "800 1.375rem/1 'Poppins', sans-serif", letterSpacing: '-0.01em' }}>
    <Box component="span" sx={{ color: 'common.white' }}>
      Keep
    </Box>
    <Box component="span" sx={{ color: '#20A17F' }}>
      Track
    </Box>
  </Box>
)
/* eslint-enable @ds/ui/no-raw-typography-style, @ds/ui/no-hardcoded-color */

const TemplateGlobal = () => {
  const { t } = useTranslation()
  const nav = useNavSections()

  return (
    <DashboardLayout
      sidebar="drawer"
      logo={<Wordmark />}
      nav={nav}
      appTitle={t('menus.appTitle')}
      version={__APP_VERSION__}
    >
      <Outlet />
    </DashboardLayout>
  )
}

export default TemplateGlobal
