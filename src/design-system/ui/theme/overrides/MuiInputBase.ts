import type { Components, Theme } from '@mui/material'
import { controlInputFontSize } from '../controlSizes'

export const MuiInputBase: Components<Theme>['MuiInputBase'] = {
  defaultProps: {
    // Needed to prevent adding a global style for every input field
    disableInjectingGlobalStyles: true,
  },
  styleOverrides: {
    // The 16px-on-touch rule (see `controlInputFontSize` — iOS Safari zooms the
    // viewport on focus below that) lives here, on the one slot *every* variant's
    // editable element carries: `.MuiInputBase-input` is on the outlined, standard
    // and filled inputs alike, and on a raw `InputBase`. So a field can't opt out of
    // it by picking a variant — the inline message editor in chat is `standard`, and
    // it zooms on an iPhone exactly like an outlined field would.
    //
    // MUI's own per-variant input styles (which emotion inserts after these) only
    // set padding, never a font-size, so this isn't overridden downstream.
    input: ({ theme }) => controlInputFontSize(theme),
  },
}
