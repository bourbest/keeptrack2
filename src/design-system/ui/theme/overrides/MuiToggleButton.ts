import type { Components, Theme } from '@mui/material'
import { controlMinHeight } from '../controlSizes'

export const MuiToggleButton: Components<Theme>['MuiToggleButton'] = {
  defaultProps: {
    // Drop the lingering focus pulsate (keeps click ripple + focus-visible outline).
    disableFocusRipple: true,
  },
  styleOverrides: {
    // Pill inside the segmented track (the group override owns the rail). Resting
    // pills are quiet — transparent, muted label — and the selected one lifts onto
    // a raised paper surface with the brand accent. Transparent border reserves the
    // selected ring's space so selecting a pill doesn't nudge its neighbours.
    root: ({ theme }) => ({
      border: '1px solid transparent',
      textTransform: 'none',
      fontWeight: 600,
      color: theme.vars.palette.text.secondary,
      '&:hover': {
        backgroundColor: 'transparent',
        color: theme.vars.palette.text.primary,
      },
      '&.Mui-selected': {
        backgroundColor: theme.vars.palette.background.paper,
        borderColor: theme.vars.palette.divider,
        color: theme.vars.palette.primary.main,
        boxShadow: theme.shadows[1],
        '&:hover': {
          backgroundColor: theme.vars.palette.background.paper,
          color: theme.vars.palette.primary.main,
        },
      },
      // Only the label fades. MUI outlines a disabled toggle, and inside a group the
      // horizontal rules blank its left edge — leaving a three-sided box around one
      // pill in a rail where nothing else is bordered.
      '&.Mui-disabled': {
        borderColor: 'transparent',
        color: theme.vars.palette.text.disabled,
      },
    }),
    // Match the shared CONTROL_HEIGHTS scale so a toggle lines up with a button/input
    // of the same size (responsive: roomier on touch incl. tablets, compact on desktop).
    sizeSmall: ({ theme }) => controlMinHeight(theme, 'small'),
    sizeMedium: ({ theme }) => controlMinHeight(theme, 'medium'),
    sizeLarge: ({ theme }) => controlMinHeight(theme, 'large'),
  },
}
