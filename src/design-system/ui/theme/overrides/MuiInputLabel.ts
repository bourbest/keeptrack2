import type { Components, Theme } from '@mui/material'

/**
 * The caption's air above its control. Exported because a `FieldGrid` bottom-aligns
 * everything in its label band: anything else that lands there (a `DataField`'s
 * label) has to end the same distance above the band's edge, or its text sits a few
 * pixels below the captions beside it.
 */
export const INPUT_LABEL_GAP = 6

export const MuiInputLabel: Components<Theme>['MuiInputLabel'] = {
  styleOverrides: {
    // Static caption above the field (mockup's field-label look).
    root: ({ theme }) => ({
      position: 'static',
      transform: 'none',
      transformOrigin: 'top left',
      maxWidth: '100%',
      fontSize: '0.8125rem',
      fontWeight: 600,
      lineHeight: 1.35,
      color: theme.vars.palette.text.secondary,
      marginBottom: INPUT_LABEL_GAP,
      '&.Mui-focused': { color: theme.vars.palette.text.secondary },
    }),
  },
}
