import { Button } from '@mui/material'
import SelectionToolbar from '@src/components/Table/SelectionToolbar'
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
    <SelectionToolbar count={count} label={t('clients.list.selected', { count })}>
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
    </SelectionToolbar>
  )
}

export default ClientSelectionBar
