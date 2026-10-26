import { Alert, Chip, Paper, Stack, Typography } from '@mui/material'
import { useOrganismRoleLabel } from '@src/components/Account/useOrganismRoleLabel'
import TemplateView from '@src/form-engine/TemplateView'
import { useFormatDay } from '@src/hooks/useFormatDay'
import type { ClientDocument } from '@src/types/client-document'
import type { FormTemplate } from '@src/types/form-template'
import { useTranslation } from 'react-i18next'

interface DocumentReadOnlyProps {
  template: FormTemplate
  document: ClientDocument
}

/** A document the user may not change (a completed note of someone else…): what it says, and why it is locked. */
const DocumentReadOnly = ({ template, document }: DocumentReadOnlyProps) => {
  const { t } = useTranslation()
  const formatDay = useFormatDay()
  const roleLabel = useOrganismRoleLabel()
  const role = roleLabel(document.authorRole)

  return (
    <Stack spacing={2}>
      <Alert severity="info">{t('documents.readOnly')}</Alert>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary">
          {t('documents.writtenBy', {
            date: formatDay(document.documentDate),
            author: role ? `${document.authorName} (${role})` : document.authorName,
          })}
        </Typography>
        {template.usesDraft && (
          <Chip
            size="small"
            label={t(`enum.documentStatus.${document.status}`)}
            color={document.status === 'draft' ? 'warning' : 'default'}
          />
        )}
      </Stack>
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <TemplateView template={template} values={document.values} />
      </Paper>
    </Stack>
  )
}

export default DocumentReadOnly
