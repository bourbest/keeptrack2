import { Stack, Toolbar, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

interface SelectionToolbarProps {
  count: number
  /** In place of "N items selected". */
  label?: string
  children: ReactNode
}

/** Above a table while rows are checked: their count, and the actions (`children`) that apply to them. Nothing at 0. */
const SelectionToolbar = ({ count, label, children }: SelectionToolbarProps) => {
  const { t } = useTranslation()
  if (count === 0) return null

  return (
    <Toolbar
      variant="dense"
      sx={{ gap: 2, bgcolor: 'action.selected', borderBottom: 1, borderColor: 'divider', flexWrap: 'wrap' }}
    >
      <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
        {label ?? t('common.selected', { count })}
      </Typography>
      <Stack direction="row" spacing={1}>
        {children}
      </Stack>
    </Toolbar>
  )
}

export default SelectionToolbar
