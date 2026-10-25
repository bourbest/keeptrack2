import type { Components, Theme } from '@mui/material'

export const MuiTableContainer: Components<Theme>['MuiTableContainer'] = {
  // Rounded, softly-shadowed surface with a hairline border and clipped corners.
  styleOverrides: {
    root: ({ theme }) => ({
      border: `1px solid ${theme.vars.palette.divider}`,
      borderRadius: theme.shape.borderRadius,
      boxShadow: theme.shadows[2],
      overflow: 'hidden',
      backgroundColor: theme.vars.palette.background.paper,
    }),
  },
}
