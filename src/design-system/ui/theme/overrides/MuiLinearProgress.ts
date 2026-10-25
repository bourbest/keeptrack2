import type { Components, Theme } from '@mui/material'

export const MuiLinearProgress: Components<Theme>['MuiLinearProgress'] = {
  styleOverrides: {
    root: {
      minHeight: 4,
    },
  },
}
