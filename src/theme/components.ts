import type { Components, Theme } from '@mui/material'
import type {} from '@mui/x-date-pickers/themeAugmentation'
import LinkComponent from './LinkComponent'

// Only what the defaults get wrong for a flat, Linear-like look, plus router links for every `href`.
export const components: Components<Theme> = {
  MuiButtonBase: {
    defaultProps: { LinkComponent },
  },
  MuiLink: {
    defaultProps: { component: LinkComponent },
  },
  // subtitle* are labels, not headings (MUI maps them to <h6>): a heading takes an h* variant or `component`.
  MuiTypography: {
    defaultProps: { variantMapping: { subtitle1: 'p', subtitle2: 'p' } },
  },
  MuiIconButton: {
    defaultProps: { LinkComponent },
  },
  MuiTab: {
    defaultProps: { LinkComponent },
  },
  MuiAppBar: {
    // The `dark` class scopes the dark scheme's variables to the bar: light text and hovers, white "Keep".
    defaultProps: { color: 'inherit', elevation: 0, className: 'dark' },
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: theme.vars.palette.background.header,
        color: theme.vars.palette.text.primary,
      }),
    },
  },
  MuiPaper: {
    // No light overlay on elevated paper in dark mode: surfaces come from the palette.
    styleOverrides: { root: { backgroundImage: 'none' } },
  },
  MuiCard: {
    defaultProps: { variant: 'outlined' },
    styleOverrides: { root: { borderRadius: 10 } },
  },
  MuiPopover: {
    styleOverrides: {
      paper: ({ theme }) => ({
        backgroundColor: theme.vars.palette.background.elevated,
        border: `1px solid ${theme.vars.palette.divider}`,
      }),
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme }) => ({
        backgroundColor: theme.vars.palette.background.elevated,
        border: `1px solid ${theme.vars.palette.divider}`,
      }),
    },
  },
  MuiDialogTitle: {
    defaultProps: { variant: 'h2' },
  },
  MuiButton: {
    defaultProps: { disableElevation: true, LinkComponent },
  },
  MuiTextField: {
    defaultProps: { size: 'small', fullWidth: true },
  },
  MuiFormControl: {
    defaultProps: { size: 'small', fullWidth: true },
  },
  // The date pickers' field is its own component: same defaults as the text fields.
  MuiPickersTextField: {
    defaultProps: { size: 'small', fullWidth: true },
  },
  MuiListItemButton: {
    defaultProps: { LinkComponent },
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: theme.shape.borderRadius,
        '&.Mui-selected, &.Mui-selected:hover': {
          backgroundColor: theme.vars.palette.action.selected,
        },
      }),
    },
  },
  MuiTable: {
    defaultProps: { size: 'small' },
  },
  MuiTooltip: {
    styleOverrides: {
      tooltip: ({ theme }) => ({ fontSize: theme.typography.pxToRem(12) }),
    },
  },
}
