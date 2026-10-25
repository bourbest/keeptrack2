import type { CSSObject, Theme } from '@mui/material'

/**
 * The keyboard focus ring. `Button` and `IconButton` both drop MUI's focus pulsate
 * (`disableFocusRipple`), so this is their whole focus affordance — defined once so
 * the pair cannot drift.
 */
export const focusRing = (theme: Theme): CSSObject => ({
  '&.Mui-focusVisible': {
    outline: `2px solid ${theme.vars.palette.primary.main}`,
    outlineOffset: 2,
  },
})
