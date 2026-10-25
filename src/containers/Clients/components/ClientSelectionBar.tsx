import { Button, Stack, Toolbar, Typography } from '@mui/material'
import { Archive, ArchiveRestore, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface ClientSelectionBarProps {
  count: number
  /** The archived view: restore and delete; archive otherwise. */
  archived: boolean
  disabled: boolean
  onArchive: () => void
  onRestore: () => void
  onDelete: () => void
}

/** Above the table while clients are checked: their count and what can be done with them. */
const ClientSelectionBar = ({ count, archived, disabled, onArchive, onRestore, onDelete }: ClientSelectionBarProps) => {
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
        {archived ? (
          <>
            <Button size="small" startIcon={<ArchiveRestore size={16} />} disabled={disabled} onClick={onRestore}>
              {t('clients.list.restore')}
            </Button>
            <Button size="small" color="error" startIcon={<Trash2 size={16} />} disabled={disabled} onClick={onDelete}>
              {t('clients.list.delete')}
            </Button>
          </>
        ) : (
          <Button size="small" startIcon={<Archive size={16} />} disabled={disabled} onClick={onArchive}>
            {t('clients.list.archive')}
          </Button>
        )}
      </Stack>
    </Toolbar>
  )
}

export default ClientSelectionBar
