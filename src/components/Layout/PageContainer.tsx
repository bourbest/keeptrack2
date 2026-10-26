import { Box, Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'

interface PageContainerProps {
  title: ReactNode
  subtitle?: ReactNode
  /** Right of the title: the page's main buttons. */
  actions?: ReactNode
  children?: ReactNode
}

/** A page's title row and content column. Printed without its actions, within the paper's own margins. */
const PageContainer = ({ title, subtitle, actions, children }: PageContainerProps) => (
  <Box sx={{ maxWidth: 1280, mx: 'auto', p: { xs: 2, md: 3 }, '@media print': { maxWidth: 'none', p: 0 } }}>
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2}
      sx={{ mb: 3, justifyContent: 'space-between', alignItems: { sm: 'center' } }}
    >
      <Stack spacing={0.5}>
        <Typography variant="h1">{title}</Typography>
        {!!subtitle && <Typography color="text.secondary">{subtitle}</Typography>}
      </Stack>
      {!!actions && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', displayPrint: 'none' }}>
          {actions}
        </Stack>
      )}
    </Stack>
    {children}
  </Box>
)

export default PageContainer
