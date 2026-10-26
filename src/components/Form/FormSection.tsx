import { Paper, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'

interface FormSectionProps {
  /** An `h2` above the fields. */
  title?: ReactNode
  /** The page's width otherwise. */
  maxWidth?: number
  children: ReactNode
}

/** A block of a form: an outlined paper, its title, its fields one below the other. */
const FormSection = ({ title, maxWidth, children }: FormSectionProps) => (
  <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, maxWidth }}>
    <Stack spacing={2}>
      {!!title && <Typography variant="h2">{title}</Typography>}
      {children}
    </Stack>
  </Paper>
)

export default FormSection
