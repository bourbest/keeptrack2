import type { Components, Theme } from '@mui/material'

export const MuiAppBar: Components<Theme>['MuiAppBar'] = {
  defaultProps: {
    color: 'default',
    enableColorOnDark: true,
    elevation: 0,
  },
  styleOverrides: {
    // Light chrome in both schemes: the paper surface with a hairline under it, text-colored icons.
    root: ({ theme }) => ({
      backgroundColor: theme.vars.palette.background.paper,
      color: theme.vars.palette.text.primary,
      borderBottom: `1px solid ${theme.vars.palette.divider}`,
      boxShadow: 'none',
    }),
  },
}
