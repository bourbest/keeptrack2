import { type Components, type Theme } from '@mui/material'
import { RATING_COLORS } from '../grade'
import { type PaletteColorKey } from '../vars'

// Soft styling for an Alert — the same recipe as the soft Chip (MuiChip): tinted
// bg + border, readable text per scheme, icon tinted to match. Keeps banners,
// snackbars, and form/error alerts in one visual family with the status chips.
// `key` is any palette color, derived from the theme (no parallel union).
const softAlert =
  (key: PaletteColorKey) =>
  ({ theme }: { theme: Theme }) => {
    const pc = theme.vars.palette[key]
    return {
      // `background` is a translucent tint, so it's layered OVER the opaque page base
      // rather than assigned to `background-color`: an alert floats (snackbar) or spans
      // the app shell (system banner), where compositing the tint against whatever
      // scrolls behind it wrecked the text contrast. Same resolved color as before on a
      // page surface, now independent of what sits behind.
      backgroundColor: theme.vars.palette.background.default,
      backgroundImage: `linear-gradient(${pc.background}, ${pc.background})`,
      border: `1px solid ${pc.border}`,
      // Same per-scheme foreground token the soft chip uses, so the two stay in family
      // by construction rather than by both spelling the scheme swap.
      color: pc.soft,
      '& .MuiAlert-icon': { color: pc.soft },
    }
  }

export const MuiAlert: Components<Theme>['MuiAlert'] = {
  // `standard` is the only variant the design system exposes (raw <Alert> is
  // lint-banned; <Banner> and the snackbar omit `variant`), so the filled/
  // outlined slots are intentionally left to MUI defaults.
  defaultProps: { variant: 'standard' },
  styleOverrides: {
    root: { fontWeight: 500 },
    // MUI leaves both flanking slots top-anchored: the icon sits at its box's padding
    // edge and the action carries a 4px top offset, so on a single-line message the
    // glyph reads ~2px high and a close/action button hangs low (visible on snackbars
    // and system banners). Center both on the row they sit in.
    icon: { alignItems: 'center' },
    action: { alignItems: 'center', paddingTop: 0 },
    // The message box stretches to the row's tallest slot (the close button on a
    // snackbar), and the text stays pinned at its padding edge — so a one-line message
    // read a few px above glyphs that are centered on the full row. Let the box hug its
    // text and center itself instead; a multi-line message is the tallest slot anyway,
    // so this only moves the single-line case.
    message: { alignSelf: 'center' },
    standardSuccess: softAlert('success'),
    standardInfo: softAlert('info'),
    standardWarning: softAlert('warning'),
    standardError: softAlert('error'),
  },
  // The extra status colors (beyond the four built-in severities) aren't built-in
  // slots, so style them via `variants` — same recipe, so `<Banner color="purple">`
  // and `<EnumBanner>` match the soft chips. The rating anchors are included so an
  // `<EnumBanner>` on a graded set paints like its chip.
  variants: [...(['primary', 'secondary', 'purple', 'blue', 'teal'] as const), ...RATING_COLORS].map((c) => ({
    props: { color: c },
    style: softAlert(c),
  })),
}
