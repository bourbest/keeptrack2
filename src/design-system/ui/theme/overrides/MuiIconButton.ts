import type { Components, Theme } from '@mui/material'
import { type ControlSize, ICON_SIZE_FOR_ICON_BUTTON, controlSquare } from '../controlSizes'
import { focusRing } from '../focusRing'
import { ICON_SIZES } from '../iconSizes'
import LinkComponent from '../LinkComponent'

// Square the button to the shared CONTROL_HEIGHTS scale (so an icon button lines up
// in height with a button/input of the same size, responsive touch→desktop, while
// staying circular) and size its Lucide glyph from the shared icon-button scale so
// the two never drift and the glyph fits inside the square.
const iconButtonSize = (theme: Theme, size: ControlSize) => {
  const glyph = ICON_SIZES[ICON_SIZE_FOR_ICON_BUTTON[size]]
  return {
    ...controlSquare(theme, size),
    '& .lucide': { width: glyph, height: glyph },
  }
}

export const MuiIconButton: Components<Theme>['MuiIconButton'] = {
  defaultProps: {
    LinkComponent,
    // Drop the lingering focus pulsate (keeps click ripple + focus-visible outline).
    disableFocusRipple: true,
  },
  styleOverrides: {
    root: ({ theme }) => focusRing(theme),
    sizeSmall: ({ theme }) => iconButtonSize(theme, 'small'),
    sizeMedium: ({ theme }) => iconButtonSize(theme, 'medium'),
    sizeLarge: ({ theme }) => iconButtonSize(theme, 'large'),
  },
}
