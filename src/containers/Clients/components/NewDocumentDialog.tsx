import { Autocomplete, Button, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import type { FormTemplate } from '@src/types/form-template'
import { useTranslation } from 'react-i18next'

interface NewDocumentDialogProps {
  templates: FormTemplate[]
  /** Closes with the chosen template's id, nothing on cancel. */
  close: (templateId?: string) => void
}

/** The templates to create a document from, open from the start and filtered as the user types. */
const NewDocumentDialog = ({ templates, close }: NewDocumentDialogProps) => {
  const { t } = useTranslation()

  return (
    <>
      <DialogTitle>{t('clients.documents.createTitle')}</DialogTitle>
      <DialogContent sx={{ '&&': { pt: 1 }, minHeight: 360 }}>
        <Autocomplete
          open
          options={templates}
          getOptionLabel={(template) => template.name}
          noOptionsText={t('clients.documents.noTemplate')}
          onChange={(_event, template) => template && close(template.id)}
          slotProps={{ listbox: { sx: { maxHeight: 280 } } }}
          renderInput={(params) => <TextField {...params} autoFocus label={t('clients.documents.template')} />}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={() => close()}>{t('common.cancel')}</Button>
      </DialogActions>
    </>
  )
}

export default NewDocumentDialog
