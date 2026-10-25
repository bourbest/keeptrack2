import type { Components, Theme } from '@mui/material'

export const MuiPaper: Components<Theme>['MuiPaper'] = {
  styleOverrides: {
    root: ({ theme }) => ({
      '.MuiPaper-root &:not(.MuiAccordion-root)': {
        backgroundColor: 'rgba(0, 0, 0, 0.025)',
        boxShadow: 'none',
        ...theme.applyStyles('dark', {
          backgroundColor: 'rgba(255, 255, 255, 0.04)',
        }),
      },
    }),
  },
}
