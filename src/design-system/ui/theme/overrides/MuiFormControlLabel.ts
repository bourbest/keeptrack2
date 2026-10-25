import type { Components, Theme } from '@mui/material'
import { controlGlyphFlush } from '../controlSizes'
import { ICON_SIZES } from '../iconSizes'

// Give selection controls room to breathe: a clear gap between the control and its
// label (the compact switch/checkbox/radio glyphs otherwise hug the text), and
// vertical rhythm so stacked options aren't crammed against the one above. Glyphs
// align flush-left under a FormLabel rather than MUI's default negative inset.
//
// Dropping MUI's inset isn't enough on its own, because each control pads around its
// own glyph: a Checkbox/Radio centres a 19px glyph inside the squared CONTROL_HEIGHTS
// hit-box, and the Switch pads its compact track with `marginInline: 9`. Left alone
// that padding lands in the layout twice over — indenting the glyph past the field
// edge beside it (by a different amount per breakpoint), *and* padding the glyph→label
// gap out to the footprint's slack plus the `gap` below. So each control's inline
// slack is collapsed on both sides: the glyph is what lines up with the fields (see
// FieldGrid's control band), and `gap` alone sets the distance to the label.
export const MuiFormControlLabel: Components<Theme>['MuiFormControlLabel'] = {
  styleOverrides: {
    root: ({ theme }) => ({
      marginLeft: 0,
      marginRight: 0,
      gap: 8,
      paddingBlock: 5,
      '& > .MuiCheckbox-root, & > .MuiRadio-root': controlGlyphFlush(theme, 'medium', Number(ICON_SIZES.md)),
      // The Switch squares nothing — its root *is* the 36×20 track, inset by its own
      // `marginInline: 9`. Zeroing both sides is the equivalent collapse.
      '& > .MuiSwitch-root': { marginInline: 0 },
    }),
  },
}
