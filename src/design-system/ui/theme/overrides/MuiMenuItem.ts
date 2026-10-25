import type { Components, Theme } from '@mui/material'
import { controlMinHeight } from '../controlSizes'

// Selected menu/option row: the same cyan tint used for selected nav rows
// (MuiListItemButton), so Select dropdowns and action menus read consistently.
export const MuiMenuItem: Components<Theme>['MuiMenuItem'] = {
  styleOverrides: {
    root: ({ theme }) => ({
      // Touch-friendly clickable row from the shared CONTROL_HEIGHTS scale (roomier
      // on touch incl. tablets, compact on desktop). No `size` prop, so use medium.
      ...controlMinHeight(theme, 'medium'),
      '&.Mui-selected, &.Mui-selected:hover': {
        backgroundColor: theme.vars.palette.primary.background,
        color: theme.vars.palette.primary.main,
        fontWeight: 500,
      },
    }),
  },
}
