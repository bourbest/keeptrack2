import { Stack, Toolbar, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** Above a table while rows are checked: their count, and the actions (`children`) that apply to them. */
const SelectionToolbar = ({ count, children }: { count: number; children: ReactNode }) => {
  const { t } = useTranslation()

  return (
    <Toolbar
      variant="dense"
      sx={{ gap: 2, bgcolor: 'action.selected', borderBottom: 1, borderColor: 'divider', flexWrap: 'wrap' }}
    >
      <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
        {t('clients.list.selected', { count })}
      </Typography>
      <Stack direction="row" spacing={1}>
        {children}
      </Stack>
    </Toolbar>
  )
}

export default SelectionToolbar
