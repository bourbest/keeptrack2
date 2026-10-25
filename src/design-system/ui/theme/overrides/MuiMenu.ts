import type { Components, Theme } from '@mui/material'

// Dropdown surface for Select popups and action menus: rounded + thin border, matching
// the mockup's `rounded-md shadow-lg ring-1`. Item states live in MuiMenuItem.
export const MuiMenu: Components<Theme>['MuiMenu'] = {
  styleOverrides: {
    paper: ({ theme }) => ({
      marginTop: 4,
      borderRadius: theme.shape.borderRadius,
      boxShadow: theme.shadows[3],
      border: `1px solid ${theme.vars.palette.divider}`,
    }),
  },
}
