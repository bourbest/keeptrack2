import { type Components, type Theme } from '@mui/material'
import { CHIP_HEIGHT } from '../controlSizes'
import { RATING_COLORS } from '../grade'
import { type PaletteColorKey } from '../vars'

// Soft "pill" styling for a colored Chip (mockup's StatusBadge): tinted bg + border,
// readable text per scheme. `key` is any palette color (derived from the theme —
// no parallel union to maintain when a palette color is added).
//
// `soft` carries the per-scheme foreground (the deepened shade in light, `main` in dark),
// so all three declarations are plain scheme-aware variables and nothing branches here.
const softChip =
  (key: PaletteColorKey) =>
  ({ theme }: { theme: Theme }) => {
    const pc = theme.vars.palette[key]
    return {
      backgroundColor: pc.background,
      borderColor: pc.border,
      color: pc.soft,
    }
  }

export const MuiChip: Components<Theme>['MuiChip'] = {
  styleOverrides: {
    // Transparent border keeps uncolored chips the same size as the bordered colored ones.
    root: { fontWeight: 500, border: '1px solid transparent', height: CHIP_HEIGHT },
    colorPrimary: softChip('primary'),
    colorSecondary: softChip('secondary'),
    colorError: softChip('error'),
    colorWarning: softChip('warning'),
    colorInfo: softChip('info'),
    colorSuccess: softChip('success'),
  },
  // Custom status hues aren't built-in color slots, so style them via `variants`. The
  // rating anchors are here too — a graded enum set resolves a value to one of them, and
  // it has to paint through this same recipe or a graded chip would read unstyled.
  variants: [...(['purple', 'blue', 'teal'] as const), ...RATING_COLORS].map((c) => ({
    props: { color: c },
    style: softChip(c),
  })),
}
