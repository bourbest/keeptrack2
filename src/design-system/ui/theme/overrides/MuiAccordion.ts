import type { Components, Theme } from '@mui/material'

export const MuiAccordion: Components<Theme>['MuiAccordion'] = {
  styleOverrides: {
    // An accordion renders a Paper, so on a Card it paints an opaque `background.paper`
    // patch and reads as a surface in its own right. `MuiPaper` already exempts it from
    // the nested-surface tint (`:not(.MuiAccordion-root)`); drop the fill too, so a
    // nested accordion is a band on the host surface rather than a stacked one.
    root: {
      '.MuiPaper-root &': { backgroundColor: 'transparent' },
    },
  },
}
