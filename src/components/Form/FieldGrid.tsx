import { Box } from '@mui/material'
import type { ReactNode } from 'react'

/** `sx` of a `FieldGrid` child that takes the whole row. */
export const FULL_ROW = { gridColumn: '1 / -1' }

/** Fields two per row from `sm`, one per row on a phone. */
const FieldGrid = ({ children }: { children: ReactNode }) => (
  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>{children}</Box>
)

export default FieldGrid
