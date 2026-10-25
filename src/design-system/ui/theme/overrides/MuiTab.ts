import type { Components, Theme } from '@mui/material'
import LinkComponent from '../LinkComponent'

export const MuiTab: Components<Theme>['MuiTab'] = {
  defaultProps: {
    LinkComponent,
  },
  styleOverrides: {
    // Rounded corners so the hover background + ripple follow the theme radius
    // (TouchRipple clips to `border-radius: inherit`) instead of reading square.
    root: ({ theme }) => ({
      fontWeight: 'bold',
      textTransform: 'uppercase',
      borderRadius: theme.shape.borderRadius,
    }),
  },
}
