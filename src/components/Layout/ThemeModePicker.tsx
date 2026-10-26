import { useColorScheme } from '@mui/material'
import TooltipIconButton from './TooltipIconButton'
import { Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** Toggles between light and dark (starting from the OS preference); the icon shows the scheme you switch to. */
const ThemeModePicker = () => {
  const { t } = useTranslation()
  const { mode, systemMode, setMode } = useColorScheme()

  // `mode` is undefined until the color scheme has resolved on the client.
  const current = mode === 'system' ? systemMode : mode
  if (!current) return null

  const next = current === 'dark' ? 'light' : 'dark'
  const label = next === 'dark' ? t('common.themeToDark') : t('common.themeToLight')
  const Icon = next === 'dark' ? Moon : Sun

  return (
    <TooltipIconButton title={label} color="inherit" onClick={() => setMode(next)}>
      <Icon />
    </TooltipIconButton>
  )
}

export default ThemeModePicker
