import { formHelperTextClasses, type Components, type Theme } from '@mui/material'
import { helperTextStyle } from '../../typography'

// The message under a field IS the `HelperText` role — same 12/16 type, same
// scheme-independent `text.hint` grey, read from the role's own style rather than
// left to MUI's caption default. The error/disabled recolors are MUI's and outrank
// this by specificity. `marginTop` is the mockup's 6px gap, off the 7.2 spacing
// scale on purpose: a spacing multiple lands on a fractional pixel.
//
// The message band shares the field's left edge. MUI indents helper text by 14px
// whenever the variant is `outlined` or `filled` (its `contained` state), to clear a
// notched outline's floating label — but this design system's label sits *above* the
// field (MuiInputLabel is `position: static`), so there is no notch to clear and the
// inset only pushes errors out of line with the control they belong to.
//
// The `contained` class is matched explicitly rather than relying on override order:
// MUI applies the 14px from a `variants` entry, so an equal-specificity `root` rule
// would depend on insertion order to win. The class selector settles it outright.
export const MuiFormHelperText: Components<Theme>['MuiFormHelperText'] = {
  styleOverrides: {
    root: ({ theme }) => ({
      ...helperTextStyle(theme),
      marginTop: 6,
      marginLeft: 0,
      marginRight: 0,
      [`&.${formHelperTextClasses.contained}`]: { marginLeft: 0, marginRight: 0 },
    }),
  },
}
