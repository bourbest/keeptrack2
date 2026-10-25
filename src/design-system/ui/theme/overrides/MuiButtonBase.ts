import type { Components, Theme } from '@mui/material'
import LinkComponent from '../LinkComponent'

export const MuiButtonBase: Components<Theme>['MuiButtonBase'] = {
  defaultProps: {
    LinkComponent,
  },
}
