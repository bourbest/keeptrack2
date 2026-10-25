import type { Components, Theme } from '@mui/material'

export const MuiTableHead: Components<Theme>['MuiTableHead'] = {
  // Header band: slate in light, the elevated surface in dark — NOT
  // the accent. Both values live in `palette.tableHead` (./palette), so the switch is
  // in the palette and this override reads one scheme-aware variable. Header text is
  // `tableHead.fg` (see MuiTableCell.head).
  styleOverrides: {
    root: ({ theme }) => ({ backgroundColor: theme.vars.palette.tableHead.bg }),
  },
}
