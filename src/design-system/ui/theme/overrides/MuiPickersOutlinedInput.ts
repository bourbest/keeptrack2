import type { Components, Theme } from '@mui/material'
import {
  ICON_SIZE_FOR_CONTROL,
  controlInputFontSize,
  controlInputReset,
  controlMinHeight,
  inputControlSize,
} from '../controlSizes'
import { ICON_SIZES } from '../iconSizes'

// Date/time pickers render a `PickersTextField` (MUI X's accessible field DOM
// structure, the v8 default) whose input is `MuiPickersOutlinedInput` — NOT the
// standard `MuiOutlinedInput`, so none of the input rules there reach it. Mirror them
// here so a picker lines up with every other input: the shell height comes from the
// shared CONTROL_HEIGHTS scale, and the open-picker (calendar/clock) glyph scales with
// the field size while the open button keeps its natural footprint instead of being
// squared by the global `MuiIconButton` sizing.
export const MuiPickersOutlinedInput: Components<Theme>['MuiPickersOutlinedInput'] = {
  styleOverrides: {
    root: ({ ownerState, theme }) => {
      const size = inputControlSize(ownerState.inputSize)
      const glyph = ICON_SIZES[ICON_SIZE_FOR_CONTROL[size]]
      return {
        // Match the shared control height (like MuiOutlinedInput) so a picker aligns
        // with a button/input of the same size instead of MUI X's taller default.
        ...controlMinHeight(theme, size),
        // Same solid `background.field` fill as MuiOutlinedInput — otherwise the picker
        // is transparent and shows the surface behind it (a dialog's `paper`, a page bg),
        // so it wouldn't match the other inputs beside it.
        backgroundColor: theme.vars.palette.background.field,
        // Focus outline in the brand accent, mirroring MuiOutlinedInput: `secondary` in
        // light, `primary` in dark (both #08ABF0).
        '&.Mui-focused .MuiPickersOutlinedInput-notchedOutline': {
          borderColor: theme.vars.palette.accent.main,
        },
        '& .MuiInputAdornment-root .lucide': { width: glyph, height: glyph },
        '& .MuiInputAdornment-root .MuiIconButton-root': { width: 'auto', height: 'auto' },
      }
    },
    // MUI X sets the picker's height through the sections container's vertical padding
    // (16.5px, or 8.5px when small). Zero it so the shell's minHeight drives the height
    // and the date sections centre via the root's `display:flex; align-items:center` —
    // exactly what `controlInputReset` does for a standard OutlinedInput.
    // Same 16px-on-touch rule as MuiOutlinedInput's `input` slot — the date sections
    // are the editable text here, so they're what iOS measures on focus.
    sectionsContainer: ({ theme }) => ({ ...controlInputReset, ...controlInputFontSize(theme) }),
    // Drop the notch. The picker's outline is a <fieldset> that sits 5px high (`top:-5`)
    // with a <legend> cutting a gap in the top border for a floating label — but our
    // label lives above the field (MuiInputLabel is `position: static`), so the border
    // should stay continuous. Mirror `MuiOutlinedInput.notchedOutline`.
    notchedOutline: {
      top: 0,
      '& legend': { display: 'none' },
    },
  },
}
