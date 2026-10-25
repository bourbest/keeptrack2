import { autocompleteClasses, type Components, type Theme } from '@mui/material'
import { ChevronDown } from 'lucide-react'
import Icon from '../../components/Icon'

// The input shell comes from MuiOutlinedInput (renderInput uses a TextField). Here we
// style the Autocomplete's own bits: the popup chevron, the listbox paper (rounded +
// bordered, matching MuiMenu), and the option hover / selected states (cyan tint, like
// selected nav rows). MUI rotates the popup icon 180° on open for free.
export const MuiAutocomplete: Components<Theme>['MuiAutocomplete'] = {
  defaultProps: {
    popupIcon: <Icon icon={ChevronDown} size="sm" />,
  },
  styleOverrides: {
    // The shell height already comes from MuiOutlinedInput's shared `minHeight`, but
    // MUI's Autocomplete re-adds vertical padding on top of it — `9px` on the input
    // root and `7.5px` on the inner input — which pushes a single-value field taller
    // than a plain TextField/Select of the same size. Zero that vertical padding so
    // the field collapses back to the shared control height and the value centres via
    // the root's `align-items: center`; tag/chip rows still grow because the height is
    // a `minHeight`. Scoped under `root` (not the `inputRoot`/`input` slots) so it
    // matches the specificity of MUI's own `.root .inputRoot .input` rule and wins on
    // source order. Horizontal padding — including the room reserved for the popup /
    // clear icons — is left untouched.
    root: {
      [`& .${autocompleteClasses.inputRoot}`]: {
        paddingTop: 0,
        paddingBottom: 0,
        [`& .${autocompleteClasses.input}`]: { paddingTop: 0, paddingBottom: 0 },
      },
    },
    popupIndicator: ({ theme }) => ({ color: theme.vars.palette.text.secondary }),
    paper: ({ theme }) => ({
      marginTop: 4,
      borderRadius: theme.shape.borderRadius,
      boxShadow: theme.shadows[3],
      border: `1px solid ${theme.vars.palette.divider}`,
    }),
    option: ({ theme }) => ({
      '&.Mui-focused': { backgroundColor: theme.vars.palette.action.hover },
      '&[aria-selected="true"]': {
        backgroundColor: theme.vars.palette.primary.background,
        color: theme.vars.palette.primary.main,
        fontWeight: 500,
      },
    }),
  },
}
