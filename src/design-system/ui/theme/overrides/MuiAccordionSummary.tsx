import type { Components, Theme } from '@mui/material'
import { ChevronDown } from 'lucide-react'
import Icon from '../../components/Icon'

export const MuiAccordionSummary: Components<Theme>['MuiAccordionSummary'] = {
  defaultProps: {
    expandIcon: <Icon icon={ChevronDown} />,
  },
  styleOverrides: {
    // `paddingInline` only, so MUI keeps its vertical padding; 24px matches `MuiCardContent`.
    root: ({ theme }) => ({
      fontWeight: 'bold',
      paddingInline: theme.spacing(3),
    }),
  },
}
