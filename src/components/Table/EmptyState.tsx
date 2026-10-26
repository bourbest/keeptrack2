import { Typography } from '@mui/material'
import type { ReactNode } from 'react'

/** In place of an empty list or table. */
const EmptyState = ({ children }: { children: ReactNode }) => (
  <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
    {children}
  </Typography>
)

export default EmptyState
