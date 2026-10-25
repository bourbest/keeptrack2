import type { Components, Theme } from '@mui/material'

export const MuiTableCell: Components<Theme>['MuiTableCell'] = {
  styleOverrides: {
    // Compact cells with a bit more horizontal breathing room so edge columns
    // (left/right-aligned) don't sit tight against the table border; hairline dividers.
    root: ({ theme }) => ({
      padding: theme.spacing(1.5, 2),
      fontSize: '0.75rem',
      borderColor: theme.vars.palette.divider,
    }),
    // Header cells: uppercase, tracked, on the `tableHead` band.
    head: ({ theme }) => ({
      color: theme.vars.palette.tableHead.fg,
      fontWeight: 600,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      borderBottom: `1px solid ${theme.vars.palette.divider}`,
    }),
  },
}
