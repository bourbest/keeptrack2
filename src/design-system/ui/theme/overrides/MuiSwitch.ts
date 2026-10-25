import type { Components, Theme } from '@mui/material'
import { controlVerticalMargin } from '../controlSizes'

// Mockup's compact iOS-style toggle: a 36×20 fully-rounded track with a 16px white
// thumb that slides 16px. "On" is brand cyan (`primary`); "off" is gray-200 on light
// / gray-600 on dark. Focus shows the soft cyan ring used elsewhere in the system.
export const MuiSwitch: Components<Theme>['MuiSwitch'] = {
  defaultProps: {
    disableRipple: true,
  },
  styleOverrides: {
    root: ({ theme }) => ({
      width: 36,
      height: 20,
      padding: 0,
      display: 'flex',
      marginInline: 9,
      // The visible track stays compact (36×20), but its hit-box is padded up to the
      // shared `medium` CONTROL_HEIGHTS footprint so the toggle lines up row-for-row
      // with a Checkbox/Radio (and text inputs) of the same size, touch→desktop.
      ...controlVerticalMargin(theme, 'medium', 20),
    }),
    switchBase: ({ theme }) => ({
      padding: 2,
      '&.Mui-checked': {
        transform: 'translateX(16px)',
        color: theme.vars.palette.common.white,
        '& + .MuiSwitch-track': {
          opacity: 1,
          backgroundColor: theme.vars.palette.primary.main,
        },
      },
      '&.Mui-focusVisible + .MuiSwitch-track': {
        boxShadow: '0 0 0 3px rgba(8, 171, 240, 0.4)',
      },
      // Disabled reads as gray, never a faded brand cyan — a washed-out `primary` still
      // looks like an actionable "on" toggle. One step off the off-track shade so the
      // checked/unchecked distinction survives.
      '&.Mui-disabled + .MuiSwitch-track': {
        opacity: 1,
        backgroundColor: theme.vars.palette.grey[300],
        ...theme.applyStyles('dark', { backgroundColor: theme.vars.palette.grey[700] }),
      },
    }),
    thumb: ({ theme }) => ({
      width: 16,
      height: 16,
      boxShadow: '0 1px 2px rgba(0, 0, 0, 0.2)',
      backgroundColor: theme.vars.palette.common.white,
    }),
    track: ({ theme }) => ({
      borderRadius: 10,
      opacity: 1,
      backgroundColor: theme.vars.palette.grey[200],
      // `shortest` (150ms) is the duration MUI gives the thumb's slide, so the colour has to
      // match it — `transitions.create` defaults to `standard` (300ms), which leaves the
      // track still fading cyan for 150ms after the thumb has already arrived. Switching
      // *off*, that reads as the "on" colour sitting to the **right** of the thumb, which is
      // the one place it never belongs.
      transition: theme.transitions.create(['background-color', 'box-shadow'], {
        duration: theme.transitions.duration.shortest,
      }),
      ...theme.applyStyles('dark', { backgroundColor: theme.vars.palette.grey[600] }),
    }),
  },
}
