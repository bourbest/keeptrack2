import type { Components, Theme } from '@mui/material'
import { schemePalette } from '../vars'

export const MuiPopover: Components<Theme>['MuiPopover'] = {
  styleOverrides: {
    // Same fix as MuiDialog: drop MUI's background-image elevation overlay and use the
    // solid `background.elevated` surface instead (a step above cards in dark).
    paper: ({ theme }) => ({
      backgroundImage: 'none',
      backgroundColor: schemePalette(theme).background.elevated,
    }),
  },
}
