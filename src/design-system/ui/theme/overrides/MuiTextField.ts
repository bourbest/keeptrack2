import type { Components, Theme } from '@mui/material'

export const MuiTextField: Components<Theme>['MuiTextField'] = {
  defaultProps: {
    variant: 'outlined',
    fullWidth: true,
    // Keep the label static above the field (MuiInputLabel/MuiOutlinedInput reposition it + drop the notch).
    slotProps: { inputLabel: { shrink: true } },
  },
  styleOverrides: {
    root: {
      '& input::-webkit-outer-spin-button, & input::-webkit-inner-spin-button': {
        display: 'none',
      },
      '& input[type=number]': {
        MozAppearance: 'textfield',
      },
    },
  },
}
