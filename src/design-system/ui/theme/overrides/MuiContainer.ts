import type { Components, Theme } from '@mui/material'

export const MuiContainer: Components<Theme>['MuiContainer'] = {
  // Page gutters — 16px on mobile, 24px from `sm`, 32px from `lg`, 64px from `xl` —
  // matched to the app-bar padding so full-width content lines up under the logo and
  // keeps comfortable breathing room from the sidebar (not edge-to-edge). The wider
  // `xl` gutter reins in the stretched feel on ultra-wide monitors without capping
  // width, so data-dense pages still use the space. Applies to page content and the
  // aligned page-action footer (both render inside a Container).
  // Guarded by `disableGutters` so opted-out containers keep their zero padding.
  styleOverrides: {
    root: ({ theme, ownerState }) => ({
      ...(!ownerState.disableGutters && {
        paddingLeft: theme.spacing(2),
        paddingRight: theme.spacing(2),
        [theme.breakpoints.up('sm')]: { paddingLeft: theme.spacing(3), paddingRight: theme.spacing(3) },
        [theme.breakpoints.up('lg')]: { paddingLeft: theme.spacing(4), paddingRight: theme.spacing(4) },
        [theme.breakpoints.up('xl')]: { paddingLeft: theme.spacing(8), paddingRight: theme.spacing(8) },
      }),
    }),
  },
}
