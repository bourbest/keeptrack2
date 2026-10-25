import type { Components, Theme } from '@mui/material'

// Mockup's "MDR slider": an 8px fully-rounded rail, cyan active track (brand
// `primary`), and an oversized circle thumb that reads navy on light surfaces and
// cyan on dark. Borders pick up the surface color so the thumb looks cut into the
// rail, and hover/active grow the soft cyan halo.
export const MuiSlider: Components<Theme>['MuiSlider'] = {
  styleOverrides: {
    root: {
      height: 8,
      // The 22px thumb needs vertical room beyond the 8px rail.
      padding: '13px 0',
    },
    // Hide the step/milestone dots on the rail — they just clutter the track. Any
    // value labels (`.MuiSlider-markLabel`) stay and carry the scale.
    mark: { display: 'none' },
    rail: ({ theme }) => ({
      height: 8,
      borderRadius: 9999,
      opacity: 1,
      backgroundColor: theme.vars.palette.grey[200],
      ...theme.applyStyles('dark', { backgroundColor: theme.vars.palette.grey[700] }),
    }),
    track: ({ theme }) => ({
      height: 8,
      border: 'none',
      borderRadius: 9999,
      // Splash "baby blue" active track in both schemes. `palette.accent` is exactly
      // that — `secondary` in light, `primary` in dark — so no scheme branch is needed.
      // (Without it MUI falls back to `primary`, which is navy in light.)
      backgroundColor: theme.vars.palette.accent.main,
    }),
    thumb: ({ theme }) => ({
      width: 22,
      height: 22,
      // Navy handle in light so it stands out on the splash track; in dark
      // `primary` resolves to splash, keeping the thumb visible on the dark surface.
      backgroundColor: theme.vars.palette.primary.main,
      border: `3px solid ${theme.vars.palette.background.paper}`,
      // Drop-shadow from the design-system shadow scale; the cyan halo (a focus
      // ring the scale doesn't carry) is layered on for hover/active feedback.
      boxShadow: theme.shadows[2],
      transition: 'box-shadow 0.15s ease',
      '&:hover, &.Mui-focusVisible': {
        boxShadow: `${theme.shadows[3]}, 0 0 0 2px rgba(8, 171, 240, 0.3)`,
      },
      '&.Mui-active': {
        boxShadow: `${theme.shadows[2]}, 0 0 0 4px rgba(8, 171, 240, 0.2)`,
      },
      ...theme.applyStyles('dark', {
        boxShadow: `${theme.shadows[2]}, 0 0 0 1px rgba(8, 171, 240, 0.3)`,
      }),
      // Disabled: the thumb must read greyed-out too (the override otherwise
      // forces navy/cyan, leaving the "boule" looking active). No cyan halo.
      '&.Mui-disabled': {
        backgroundColor: theme.vars.palette.grey[400],
        boxShadow: theme.shadows[1],
        ...theme.applyStyles('dark', { backgroundColor: theme.vars.palette.grey[600] }),
      },
    }),
  },
}
