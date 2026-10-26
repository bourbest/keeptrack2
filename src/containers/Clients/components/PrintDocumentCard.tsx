import { Card, CardContent, Chip, Stack, Typography } from '@mui/material'
import { useOrganismRoleLabel } from '@src/components/Account/useOrganismRoleLabel'
import TemplateView from '@src/form-engine/TemplateView'
import { useFormatDay } from '@src/hooks/useFormatDay'
import type { ClientDocument } from '@src/types/client-document'
import type { FormTemplate } from '@src/types/form-template'
import { useTranslation } from 'react-i18next'

interface PrintDocumentCardProps {
  document: ClientDocument
  /** Undefined when the template is not found: a fallback title, no values. */
  template: FormTemplate | undefined
}

/** A document as printed: template and day, draft chip, author and role, then its values on the template's grids. */
const PrintDocumentCard = ({ document, template }: PrintDocumentCardProps) => {
  const { t } = useTranslation()
  const formatDay = useFormatDay()
  const roleLabel = useOrganismRoleLabel()
  const role = roleLabel(document.authorRole)

  return (
    <Card>
      <CardContent>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
          <Typography variant="h3" sx={{ flexGrow: 1 }}>
            {`${template?.name ?? t('clients.print.unknownTemplate')} — ${formatDay(document.documentDate)}`}
          </Typography>
          {document.status === 'draft' && <Chip size="small" color="warning" label={t('enum.documentStatus.draft')} />}
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {role ? `${document.authorName} (${role})` : document.authorName}
        </Typography>
        {template ? (
          // Under the card's `h3`: the template's titles from `h4`.
          <TemplateView template={template} values={document.values} headingOffset={2} />
        ) : (
          <Typography color="text.secondary">{t('clients.print.templateNotFound')}</Typography>
        )}
      </CardContent>
    </Card>
  )
}

export default PrintDocumentCard
