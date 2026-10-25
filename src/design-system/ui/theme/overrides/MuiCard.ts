import type { Components, Theme } from '@mui/material'
import { hoverLift } from '../../motion/hover'

export const MuiCard: Components<Theme>['MuiCard'] = {
  // Flat-bordered + softly shadowed (mockup's rounded-xl border shadow-card).
  defaultProps: {
    elevation: 0,
  },
  styleOverrides: {
    root: ({ theme }) => ({
      border: `1px solid ${theme.vars.palette.divider}`,
      boxShadow: theme.shadows[2],
      // A card that contains a CardActionArea is clickable — give it the interactive
      // hover-lift automatically. Static content cards (no action area) get nothing.
      '&:has(.MuiCardActionArea-root)': hoverLift(theme),
    }),
  },
}
