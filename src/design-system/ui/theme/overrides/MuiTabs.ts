import type { Components, Theme } from '@mui/material'

export const MuiTabs: Components<Theme>['MuiTabs'] = {
  // The active tab + its indicator use the brand Splash Blue (`secondary`) — the
  // "baby blue" accent — rather than the navy `primary`, which would read as near
  // black. Non-selected tabs keep the default muted text color.
  defaultProps: {
    indicatorColor: 'secondary',
    textColor: 'secondary',
  },
  styleOverrides: {
    // `secondary` is the splash accent in light but lightens to a pale navy in dark, so
    // the indicator and the selected-tab label read `palette.accent` — resolved per
    // scheme once — keeping the active tab splash "baby blue" in both. Scoped to the
    // secondary default so a consumer that sets another `indicatorColor`/`textColor` is
    // untouched.
    root: ({ theme, ownerState }) => ({
      ...(ownerState.indicatorColor === 'secondary'
        ? { '& .MuiTabs-indicator': { backgroundColor: theme.vars.palette.accent.main } }
        : {}),
      ...(ownerState.textColor === 'secondary'
        ? { '& .MuiTab-root.Mui-selected': { color: theme.vars.palette.accent.main } }
        : {}),
    }),
  },
}
