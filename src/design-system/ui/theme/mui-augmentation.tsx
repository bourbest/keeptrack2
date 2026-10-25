import { type PaletteColorOptions } from '@mui/material/styles'
// Adds the X-pickers component slots (MuiDatePicker, MuiDateTimePicker, …) to
// `Components<Theme>`, so the theme can default their `openPickerIcon` to a lucide glyph.
import type {} from '@mui/x-date-pickers/themeAugmentation'

declare module '@mui/material/styles' {
  interface CssThemeVariables {
    enabled: true
  }

  interface PaletteColor {
    background: string
    /** Slightly stronger soft tint, for the hover state of a `background`-tinted surface. */
    backgroundHover: string
    border: string
    /**
     * Foreground on a `background`-tinted surface (soft chip, banner). Per scheme: the
     * deepened `dark` shade in light, `main` in dark — so the Chip/Alert overrides read one
     * token instead of branching on the scheme.
     */
    soft: string
  }

  interface TypeText {
    /**
     * The quiet grey of a hint under a control — the `HelperText` role and every
     * field's message band. Gray-500 in light, gray-400 in dark: its own entry
     * because it lines up with neither `secondary` nor `disabled` in both schemes.
     */
    hint: string
  }

  interface SimplePaletteColorOptions {
    background?: string
    backgroundHover?: string
    border?: string
    soft?: string
  }

  interface Palette {
    rating1: PaletteColor
    rating2: PaletteColor
    rating3: PaletteColor
    rating4: PaletteColor
    rating5: PaletteColor
    rating6: PaletteColor
    // Status hues missing from the default palette (purple/blue/teal); green→success,
    // amber→warning, gray→default cover the rest. Used for soft status chips.
    purple: PaletteColor
    blue: PaletteColor
    teal: PaletteColor
    sky: PaletteColor
    /**
     * The interactive accent (focus rings, selected nav row, tab indicator, links).
     * Read this instead of picking a brand slot per scheme.
     */
    accent: PaletteColor
    /**
     * The scrim behind a dialog: gray-900 at 50% in light, pure black at 60% in dark —
     * gray-900 IS the page background in dark, so a veil built from it would not read.
     */
    overlay: string
    /**
     * The table header band: a quiet slate band in light, the elevated surface in dark.
     */
    tableHead: { bg: string; fg: string }
    /** The original logo colors (navy / green) — wordmark and splash only. */
    legacy: { navy: string; green: string }
  }

  interface PaletteOptions {
    rating1?: PaletteColorOptions
    rating2?: PaletteColorOptions
    rating3?: PaletteColorOptions
    rating4?: PaletteColorOptions
    rating5?: PaletteColorOptions
    rating6?: PaletteColorOptions
    purple?: PaletteColorOptions
    blue?: PaletteColorOptions
    teal?: PaletteColorOptions
    sky?: PaletteColorOptions
    accent?: PaletteColorOptions
    overlay?: string
    tableHead?: { bg?: string; fg?: string }
    legacy?: { navy: string; green: string }
    // MUI resolves `Palette.Tooltip.bg` but omits it from the input `PaletteOptions`;
    // widen it so the tooltip bubble color can be set as a palette token.
    Tooltip?: { bg?: string }
  }

  interface TypeBackground {
    /** Solid fill behind form inputs (OutlinedInput). Light: white; dark: a cool blue-grey. */
    field: string
    /**
     * A surface a shade recessed from `paper` — the action band closing a dialog
     * (DialogActions) and the rest fill of a selection card. State fills layer *over*
     * it as a `background-image` overlay, so the recess is kept rather than replaced.
     */
    sunken: string
    /** Floating surfaces (menus, popovers, dialogs, tooltips): white in light, a step above `paper` in dark. */
    elevated: string
  }
}

declare module '@mui/material/Chip' {
  // Allow the status hues as Chip colors, e.g. `<Chip color="purple" />`. The rating
  // anchors ride the same soft recipe so a graded enum set can paint a chip; they are
  // excluded from `StatusColor`, so nothing hand-writes one (see theme/vars).
  interface ChipPropsColorOverrides {
    purple: true
    blue: true
    teal: true
    sky: true
    rating1: true
    rating2: true
    rating3: true
    rating4: true
    rating5: true
    rating6: true
  }
}

declare module '@mui/material/Alert' {
  // Allow the full status palette as Alert/Banner colors (beyond the four built-in
  // severities), so `<Banner>` and `<EnumBanner>` cover the same range as the chips.
  interface AlertPropsColorOverrides {
    primary: true
    secondary: true
    purple: true
    blue: true
    teal: true
    sky: true
    rating1: true
    rating2: true
    rating3: true
    rating4: true
    rating5: true
    rating6: true
  }
}

// Unlock `size="large"` on inputs. MUI natively caps inputs at `small`/`medium`
// (unlike buttons), but the design system shares one CONTROL_HEIGHTS scale that
// includes `large` — so an input can line up pixel-for-pixel with a `large` button.
// The height itself is wired in the input overrides via `inputControlSize`/
// `controlMinHeight`; these augmentations only widen the accepted `size` union.
// Each interface backs the `size` prop of a different piece of the input stack, so
// all must be widened for `<TextField size="large">` (and Select/Autocomplete,
// which forward through the same parts) to type-check end to end.
declare module '@mui/material/TextField' {
  interface TextFieldPropsSizeOverrides {
    large: true
  }
}

declare module '@mui/material/InputBase' {
  // Backs OutlinedInput / Input / Select, which all render an InputBase.
  interface InputBasePropsSizeOverrides {
    large: true
  }
}

declare module '@mui/material/FormControl' {
  interface FormControlPropsSizeOverrides {
    large: true
  }
}

declare module '@mui/material/InputLabel' {
  interface InputLabelPropsSizeOverrides {
    large: true
  }
}

declare module '@mui/material/Autocomplete' {
  interface AutocompletePropsSizeOverrides {
    large: true
  }
}
