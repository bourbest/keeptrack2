import type { Components, Theme } from '@mui/material'
import { Calendar } from 'lucide-react'
import Icon from '../../components/Icon'

// Swap MUI X's default calendar glyph for the design-system lucide one (via the
// <Icon> wrapper), matching how Select/Autocomplete get their chevron. Set on both
// the date and date-time pickers so every popup trigger reads the same.
const OpenPickerIcon = () => <Icon icon={Calendar} size="sm" />

// MUI X pickers render their own text field and don't inherit MuiTextField's
// defaults (e.g. `fullWidth`), so set them on the picker's textField slot to
// match the default fields.
export const MuiDatePicker: Components<Theme>['MuiDatePicker'] = {
  defaultProps: {
    slots: { openPickerIcon: OpenPickerIcon },
    slotProps: { textField: { fullWidth: true } },
  },
}

export const MuiDateTimePicker: Components<Theme>['MuiDateTimePicker'] = {
  defaultProps: {
    slots: { openPickerIcon: OpenPickerIcon },
    slotProps: { textField: { fullWidth: true } },
  },
}
