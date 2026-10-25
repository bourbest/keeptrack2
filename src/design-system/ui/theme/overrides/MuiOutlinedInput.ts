import type { Components, Theme } from '@mui/material'
import { ICON_SIZE_FOR_CONTROL, controlInputReset, controlMinHeight, inputControlSize } from '../controlSizes'
import { ICON_SIZES } from '../iconSizes'

export const MuiOutlinedInput: Components<Theme>['MuiOutlinedInput'] = {
  styleOverrides: {
    // No notch — the label lives above, so the border stays continuous.
    notchedOutline: {
      top: 0,
      '& legend': { display: 'none' },
    },
    // Size the shell from the shared CONTROL_HEIGHTS scale so single-line inputs
    // (incl. Select/Autocomplete/pickers, which render an OutlinedInput) match a
    // button of the same size. `minHeight` (not a fixed height) lets multiline and
    // wrapping tag/chip inputs still grow.
    root: ({ ownerState, theme }) => {
      const size = inputControlSize(ownerState.size)
      const glyph = ICON_SIZES[ICON_SIZE_FOR_CONTROL[size]]
      return {
        ...controlMinHeight(theme, size),
        // Solid field background via the `background.field` palette token: white on
        // light, a cool blue-grey (#374151) on dark — a step lighter than `paper` so
        // fields stand out on cards/dialogs. One scheme-aware token, no per-mode override.
        backgroundColor: theme.vars.palette.background.field,
        // Focus outline in the brand splash accent ("baby blue"), matching the
        // mockup's blue focus: `secondary` in light, `primary` in dark (both #08ABF0).
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
          borderColor: theme.vars.palette.accent.main,
        },
        // Scale the input's glyphs — Select chevron, Autocomplete indicators, and
        // start/end adornment icons (date-picker, search, dollar) — to the shared
        // inline-icon size so they fit the input at every size.
        '& .MuiSelect-icon, & .MuiInputAdornment-root .lucide, & .MuiAutocomplete-endAdornment .lucide': {
          width: glyph,
          height: glyph,
        },
        // Icon buttons that live *inside* the input (autocomplete indicators,
        // date-picker/adornment buttons) keep their natural MUI-managed footprint —
        // the global IconButton square-sizing would otherwise widen the adornment area.
        '& .MuiInputAdornment-root .MuiIconButton-root, & .MuiAutocomplete-endAdornment .MuiIconButton-root': {
          width: 'auto',
          height: 'auto',
        },
      }
    },
    // Zero the input's own vertical padding so the shell's minHeight drives the
    // height and the text centres inside it. (The editable text's 16px-on-touch size
    // comes from `MuiInputBase`'s `input` slot, which this element also carries — one
    // home for the rule, so the standard/filled variants get it too.)
    input: controlInputReset,
  },
}
