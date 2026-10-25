import type { Components, Theme } from '@mui/material'
import { ChevronDown } from 'lucide-react'
import Icon from '../../components/Icon'

// The trigger box (border, radius, static label, focus) comes from MuiOutlinedInput /
// MuiInputLabel. Here we only swap MUI's default arrow for the mockup's chevron — MUI
// adds `.MuiSelect-iconOpen` (rotate 180°) on open for free. The dropdown list itself
// is a Menu, styled in MuiMenu / MuiMenuItem.
export const MuiSelect: Components<Theme>['MuiSelect'] = {
  defaultProps: {
    // `props` carries the `.MuiSelect-icon(Open)` className for positioning + rotation.
    IconComponent: (props) => <Icon icon={ChevronDown} size="sm" {...props} />,
  },
  styleOverrides: {
    icon: ({ theme }) => ({
      color: theme.vars.palette.text.secondary,
      right: 8,
    }),
  },
}
