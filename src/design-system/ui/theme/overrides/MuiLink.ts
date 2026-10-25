import type { Components, Theme } from '@mui/material'
import LinkComponent from '../LinkComponent'

export const MuiLink: Components<Theme>['MuiLink'] = {
  defaultProps: {
    component: LinkComponent,
    underline: 'hover',
    // Splash "baby blue" links (secondary), not the navy primary. Links that opt
    // into the surrounding color still pass `color="inherit"` explicitly.
    color: 'secondary',
  },
  styleOverrides: {
    // Links are splash "baby blue" in both schemes. `secondary` is that colour in light
    // but lightens to a pale navy in dark, so the link reads `palette.accent` — which is
    // resolved per scheme once (secondary in light, primary in dark). MUI Link has no
    // color utility class to target, so scope via `ownerState.color`; this leaves
    // `color="inherit"` links (app-bar contact line, back links) untouched.
    root: ({ theme, ownerState }) => ({
      ...(ownerState.color === 'secondary' ? { color: theme.vars.palette.accent.main } : {}),
    }),
  },
}
