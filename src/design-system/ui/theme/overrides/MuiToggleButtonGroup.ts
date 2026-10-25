import type { Components, Theme } from '@mui/material'
import { toggleButtonGroupClasses } from '@mui/material'
import { controlMinHeight, inputControlSize } from '../controlSizes'

// Segmented-control track (the mockup's stats-period filter): the pills sit inside
// a soft neutral rail with a little breathing room, rather than MUI's default
// connected-border row. The pill *look* lives on `MuiToggleButton`; this owns the
// container — the rail background, the padding, and the gap between pills.
export const MuiToggleButtonGroup: Components<Theme>['MuiToggleButtonGroup'] = {
  styleOverrides: {
    root: ({ theme, ownerState }) => ({
      display: 'inline-flex',
      flexWrap: 'wrap',
      alignItems: 'stretch',
      gap: theme.spacing(0.5),
      padding: theme.spacing(0.5),
      borderRadius: 8,
      backgroundColor: theme.vars.palette.grey[100],
      ...theme.applyStyles('dark', { backgroundColor: 'rgba(0, 0, 0, 0.2)' }),
      // The rail is the control: it carries the shared CONTROL_HEIGHTS footprint for
      // its `size`, so a group lines up with a button/input of the same size. Inline
      // flow centres it like a ButtonBase rather than sitting it on the text baseline.
      ...controlMinHeight(theme, inputControlSize(ownerState.size)),
      verticalAlign: 'middle',
      // `fullWidth` stretches the rail and splits it evenly between the pills: the
      // row must stop wrapping, or a pill asking for the full width would drop onto
      // its own line instead of sharing.
      ...(ownerState.fullWidth && {
        display: 'flex',
        width: '100%',
        flexWrap: 'nowrap',
      }),
      [`& .${toggleButtonGroupClasses.grouped}`]: {
        margin: 0,
        borderRadius: theme.shape.borderRadius,
        // Pills stretch to the rail instead of sizing it: their own minHeight *and*
        // vertical padding would stack on top of the rail's padding and push the group
        // past the control footprint. The label stays centred via ToggleButton's flex.
        minHeight: 0,
        paddingBlock: 0,
        ...(ownerState.fullWidth && { flex: '1 1 0', minWidth: 0 }),
      },
    }),
  },
}
