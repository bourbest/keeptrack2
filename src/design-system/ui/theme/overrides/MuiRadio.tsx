import type { Components, Theme } from '@mui/material'
import { Circle, CircleDot } from 'lucide-react'
import Icon from '../../components/Icon'
import { controlSquare } from '../controlSizes'

// Lucide circle glyphs (via the <Icon> wrapper): a gray ring when empty, the
// brand-cyan dotted ring when selected — the radio counterpart to the checkbox's
// square glyphs. Cyan focus halo + disabled fade come from the radio's state classes.
export const MuiRadio: Components<Theme>['MuiRadio'] = {
  defaultProps: {
    // Ripple ON (MUI's default) — the press feedback for a selection control, clipped to the
    // root's `border-radius: 50%`. A click on the label beside the dot produces no ripple of
    // its own; `useControlRipple` drives this one from the wrapper.
    //
    // The *focus* ripple is off (as on the Checkbox): it pulsates to full size and persists
    // until blur, which is a second focus affordance on top of the cyan halo below and made
    // the first click read brighter than the ones after it.
    disableFocusRipple: true,
    icon: <Icon icon={Circle} size="md" color="action" />,
    checkedIcon: <Icon icon={CircleDot} size="md" color="primary" />,
  },
  styleOverrides: {
    // Square the control to the shared `medium` CONTROL_HEIGHTS footprint (centering
    // the glyph) so it matches the Switch/Checkbox and lines up with inputs of the same size.
    root: ({ theme }) => ({
      padding: 0,
      ...controlSquare(theme, 'medium'),
      // No hover disc — same reason as the Checkbox: MUI gates a circular hover background
      // on `disableRipple: false`, so enabling the ripple switched it on. Hover belongs to
      // the row or card the control sits on.
      '&:hover': { backgroundColor: 'transparent' },
      '& svg': {
        borderRadius: '50%',
        transition: theme.transitions.create('box-shadow'),
      },
      '&.Mui-focusVisible svg': { boxShadow: '0 0 0 3px rgba(8, 171, 240, 0.4)' },
      '&.Mui-disabled svg': { opacity: 0.5 },
    }),
  },
}
