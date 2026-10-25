import type { Components, Theme } from '@mui/material'

// `dividers` draws a rule on both edges, but the action band below carries its
// own top rule (see `actionBandStyles`) — keeping both stacks two 1px lines into
// one 2px seam. The content keeps the rule under the header; the band owns the
// one above itself.
export const MuiDialogContent: Components<Theme>['MuiDialogContent'] = {
  styleOverrides: {
    dividers: { borderBottom: 'none' },
  },
}
