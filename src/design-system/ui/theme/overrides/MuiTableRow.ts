import type { Components, Theme } from '@mui/material'

export const MuiTableRow: Components<Theme>['MuiTableRow'] = {
  styleOverrides: {
    root: ({ theme }) => ({
      // Body rows highlight on hover.
      '.MuiTableBody-root &:hover': {
        backgroundColor: theme.vars.palette.action.hover,
      },
      // Last body row has no divider.
      '.MuiTableBody-root &:last-child .MuiTableCell-root': {
        borderBottom: 0,
      },
    }),
  },
}
