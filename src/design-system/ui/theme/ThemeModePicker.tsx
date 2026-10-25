import { IconButton, styled, Tooltip, useColorScheme } from '@mui/material'
import { Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'

// Crossfade + rotate between the sun/moon glyphs on toggle. Both icons stack in a
// single grid cell; the active one sits at rest (opacity 1, no transform) while the
// inactive one is rotated + scaled down and faded out — so switching animates the
// outgoing glyph out and the incoming glyph in. `theme.transitions` keeps the
// timing on-system, and the animation is dropped under `prefers-reduced-motion`
// (an instant swap for users who opt out).
const IconSwap = styled('span')(({ theme }) => ({
  display: 'grid',
  placeItems: 'center',
  '& .theme-icon': {
    gridArea: '1 / 1',
    display: 'inline-flex',
    transition: theme.transitions.create(['opacity', 'transform'], {
      duration: theme.transitions.duration.short,
    }),
    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
  },
  '& .theme-icon[data-active="false"]': {
    opacity: 0,
    transform: 'rotate(-90deg) scale(0.5)',
  },
}))

const ThemeModePicker = () => {
  const { t } = useTranslation('global')
  const { mode, systemMode, setMode } = useColorScheme()
  const isDark = (mode === 'system' ? systemMode : mode) === 'dark'
  // Show the *target* affordance (what you'd switch to), not the current mode: the
  // moon in light, the sun in dark.
  const label = isDark ? t('theme.light') : t('theme.dark')
  return (
    <Tooltip title={label}>
      <IconButton color="inherit" aria-label={label} onClick={() => setMode(isDark ? 'light' : 'dark')}>
        <IconSwap>
          <span className="theme-icon" data-active={String(!isDark)}>
            <Icon icon={Moon} />
          </span>
          <span className="theme-icon" data-active={String(isDark)}>
            <Icon icon={Sun} />
          </span>
        </IconSwap>
      </IconButton>
    </Tooltip>
  )
}

export default ThemeModePicker
