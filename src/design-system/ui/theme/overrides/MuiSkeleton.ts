import type { Components, Theme } from '@mui/material'

/**
 * Skeletons shimmer with a gentle left-to-right wave (a subtle sheen) instead of
 * MUI's default opacity pulse — calmer and more "content is forming" for a
 * dashboard's loading states. The base tint comes from the theme's `action.hover`
 * token so it follows light/dark; the sweep keeps MUI's soft default sheen, just
 * eased a touch slower so it reads as a subtle shimmer rather than a flash.
 */
export const MuiSkeleton: Components<Theme>['MuiSkeleton'] = {
  defaultProps: { animation: 'wave' },
  styleOverrides: {
    root: ({ theme }) => ({
      backgroundColor: theme.vars.palette.action.hover,
    }),
    wave: {
      '&::after': { animationDuration: '1.8s' },
    },
  },
}
