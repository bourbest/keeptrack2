import type { Components, Theme } from '@mui/material'

export const MuiTypography: Components<Theme>['MuiTypography'] = {
  styleOverrides: {
    subtitle2: ({ theme }) => ({
      color: theme.vars.palette.text.secondary,
      fontWeight: 'bold',
    }),
  },
}
