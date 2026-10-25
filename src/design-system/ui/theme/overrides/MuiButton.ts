import { type Components, type Theme } from '@mui/material'
import { controlMinHeight } from '../controlSizes'
import { focusRing } from '../focusRing'
import LinkComponent from '../LinkComponent'

// Button *looks* are owned by `ActionButton` + the `BUTTON_LOOK` mapper
// (src/button.tsx) via tone+emphasis — not here. This base only carries behavior
// defaults that must apply to EVERY button, including the ones MUI renders
// internally (date-picker action bar, data-grid toolbar) that no tone wraps.
export const MuiButton: Components<Theme>['MuiButton'] = {
  defaultProps: {
    LinkComponent,
    loadingPosition: 'start',
    // Drop focus pulsate (keeps click ripple + focus-visible outline).
    disableFocusRipple: true,
  },
  styleOverrides: {
    root: ({ theme }) => focusRing(theme),
    // Heights come from the shared CONTROL_HEIGHTS scale so a button lines up with
    // an input of the same size — responsive (roomier on touch devices incl.
    // tablets, compact on desktop).
    sizeSmall: ({ theme }) => controlMinHeight(theme, 'small'),
    sizeMedium: ({ theme }) => controlMinHeight(theme, 'medium'),
    sizeLarge: ({ theme }) => controlMinHeight(theme, 'large'),
    // The default "normal" action (ActionButton tone=default) maps to
    // outlined+secondary. Render it as a NEUTRAL white/grey button — matching the
    // mockup's secondary buttons and the input fields — instead of a splash-blue
    // outline. Semantic tones (error/warning/success) and the filled principal
    // button are unaffected (they use their own color slots).
    outlinedSecondary: ({ theme }) => ({
      color: theme.vars.palette.text.primary,
      borderColor: theme.vars.palette.divider,
      backgroundColor: theme.vars.palette.background.paper,
      '&:hover': {
        borderColor: theme.vars.palette.divider,
        backgroundColor: theme.vars.palette.action.hover,
      },
    }),
  },
}
