import type { Components, Theme } from '@mui/material'
import { Square, SquareCheck, SquareMinus } from 'lucide-react'
import Icon from '../../components/Icon'
import { controlSquare } from '../controlSizes'

// Lucide square glyphs (via the <Icon> wrapper): a gray outline square when empty,
// the brand-cyan checked/indeterminate squares when selected. The cyan focus halo +
// disabled fade are applied to the glyph from the checkbox's state classes.
export const MuiCheckbox: Components<Theme>['MuiCheckbox'] = {
  defaultProps: {
    // Ripple ON (MUI's default) — the press feedback for a selection control. It clips to
    // the root's `border-radius: 50%` (from SwitchBase), so it reads as a circle around the
    // square glyph, which is the Material behaviour. A click on the *label* beside the
    // control rather than on the control itself produces no ripple of its own — see
    // `useControlRipple`, which drives this one from the wrapper.
    //
    // The *focus* ripple is off: `SwitchBase` turns it on by default, and it pulsates a
    // ripple that snaps to full size in 200ms and then persists until blur — a second focus
    // affordance on top of the cyan halo below, and the reason a first click looked brighter
    // than the ones after it. Focus is the halo's job; the ripple only ever means "pressed".
    disableFocusRipple: true,
    icon: <Icon icon={Square} size="md" color="action" />,
    checkedIcon: <Icon icon={SquareCheck} size="md" color="primary" />,
    indeterminateIcon: <Icon icon={SquareMinus} size="md" color="primary" />,
  },
  styleOverrides: {
    // Square the control to the shared `medium` CONTROL_HEIGHTS footprint (centering
    // the glyph) so it matches the Switch/Radio and lines up with inputs of the same size.
    root: ({ theme }) => ({
      padding: 0,
      ...controlSquare(theme, 'medium'),
      // No hover disc. MUI gates a circular hover background on `disableRipple: false`, so
      // enabling the ripple switched it on — a grey halo around the glyph, sized to the
      // control's whole 44/36px footprint rather than to the 19px box you are pointing at.
      // Hover belongs to the row or card the control sits on; the control itself only
      // reacts to a press.
      '&:hover': { backgroundColor: 'transparent' },
      '& svg': {
        borderRadius: 5,
        transition: theme.transitions.create('box-shadow'),
      },
      '&.Mui-focusVisible svg': { boxShadow: '0 0 0 3px rgba(8, 171, 240, 0.4)' },
      '&.Mui-disabled svg': { opacity: 0.5 },
    }),
  },
}
