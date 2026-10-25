import type { Components, Theme } from '@mui/material'
import { controlMinHeight } from '../controlSizes'
import LinkComponent from '../LinkComponent'

export const MuiListItemButton: Components<Theme>['MuiListItemButton'] = {
  defaultProps: {
    LinkComponent,
  },
  styleOverrides: {
    root: ({ theme }) => {
      const accent = theme.vars.palette.accent
      return {
        // Touch-friendly clickable row from the shared CONTROL_HEIGHTS scale (roomier
        // on touch incl. tablets, compact on desktop). No `size` prop, so use medium.
        // The wrapping ListItem has no fixed height, so it grows to fit this row.
        ...controlMinHeight(theme, 'medium'),
        // Active nav row: the brand splash "baby blue" tint (mockup's bg-blue-50 + blue
        // text). That accent lives in `secondary` in light and `primary` in dark, which is
        // resolved once into `palette.accent` — so this reads one token per declaration.
        //
        // A nav row announces itself by restyling its own label; a selection row must not
        // touch its contents at all, which is why `SelectionRow` styles itself instead.
        '&.Mui-selected': {
          backgroundColor: accent.background,
          color: accent.main,
          fontWeight: 500,
          '& .MuiListItemIcon-root': { color: accent.main },
          '&:hover': { backgroundColor: accent.backgroundHover },
        },
      }
    },
  },
}
