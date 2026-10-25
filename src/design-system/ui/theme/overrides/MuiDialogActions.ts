import type { Components, Theme } from '@mui/material'
import { actionBandStyles } from '../surface'

// The action band closing a raw `<Dialog>`. The design system's own dialogs go
// through `DialogFooter` → `ActionFooter`, which paints the same band from the
// same definition — this override is a consumer of it, not its owner.
export const MuiDialogActions: Components<Theme>['MuiDialogActions'] = {
  styleOverrides: {
    root: ({ theme }) => actionBandStyles(theme),
  },
}
