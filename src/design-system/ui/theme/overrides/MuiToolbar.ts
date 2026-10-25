import type { Components, Theme } from '@mui/material'

export const MuiToolbar: Components<Theme>['MuiToolbar'] = {
  // App-bar gutters matched to the mockup header (px-4 / sm:px-6 / lg:px-8 =
  // 16/24/32) so the logo starts at the same offset as the design. Skipped for
  // `disableGutters` toolbars (e.g. the sidebar header, which sets its own padding).
  styleOverrides: {
    root: ({ ownerState, theme }) => ({
      ...(!ownerState.disableGutters && {
        paddingLeft: theme.spacing(2),
        paddingRight: theme.spacing(2),
        [theme.breakpoints.up('sm')]: { paddingLeft: theme.spacing(3), paddingRight: theme.spacing(3) },
        [theme.breakpoints.up('lg')]: { paddingLeft: theme.spacing(4), paddingRight: theme.spacing(4) },
      }),
    }),
  },
}
