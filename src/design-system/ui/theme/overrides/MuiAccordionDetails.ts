import type { Components, Theme } from '@mui/material'

export const MuiAccordionDetails: Components<Theme>['MuiAccordionDetails'] = {
  styleOverrides: {
    // Same 24px inline inset as the summary, so a question and its answer share one left edge.
    root: ({ theme }) => ({
      paddingInline: theme.spacing(3),
    }),
  },
}
