import type { Components, Theme } from '@mui/material'
import { schemePalette } from '../vars'

export const MuiDialog: Components<Theme>['MuiDialog'] = {
  defaultProps: {
    // Default width; confirm/search dialogs narrow to 'xs' in their hooks.
    maxWidth: 'md',
    fullWidth: true,
    slotProps: {
      // The scrim — on the Dialog's own slot, never a `MuiBackdrop` rule: Popover's backdrop is invisible.
      backdrop: {
        sx: (theme) => ({
          backgroundColor: schemePalette(theme).overlay,
          backdropFilter: 'blur(4px)',
          WebkitBackdropFilter: 'blur(4px)',
        }),
      },
    },
  },
  styleOverrides: {
    // MUI lightens high-elevation Paper with a background-image overlay (a Dialog
    // defaults to elevation 24). Drop it for the solid `background.elevated` surface,
    // a step above cards in dark; its drop shadow is unaffected.
    // The outline is the same hairline the content dividers draw, so the frame and
    // the rules inside it read as one system (a Card is bordered the same way).
    paper: ({ theme }) => ({
      backgroundImage: 'none',
      backgroundColor: schemePalette(theme).background.elevated,
      border: `1px solid ${schemePalette(theme).divider}`,
    }),
  },
}
