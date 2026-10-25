import type { Components, Theme } from '@mui/material'

export const MuiTable: Components<Theme>['MuiTable'] = {
  // Separate borders + zero spacing let the rounded TableContainer clip cleanly.
  styleOverrides: {
    root: {
      borderCollapse: 'separate',
      borderSpacing: 0,
    },
  },
}
