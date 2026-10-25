import type { Components, Theme } from '@mui/material'
import { surfaceGutter } from '../surface'

// Restate the surface gutter horizontally, so a header's title starts on the same
// edge as the `CardContent` below it.
export const MuiCardHeader: Components<Theme>['MuiCardHeader'] = {
  styleOverrides: {
    root: ({ theme }) => ({
      padding: `${theme.spacing(2)} ${surfaceGutter(theme)}`,
    }),
  },
}
