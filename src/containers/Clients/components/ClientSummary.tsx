import { Card, CardContent, Chip, Grid, Stack, Typography, type Theme } from '@mui/material'
import { useClientChoiceLabel } from '@src/components/Client/useClientChoiceLabel'
import { fromQuillHtml } from '@src/components/Form/quill-html'
import { richTextContentSx } from '@src/components/Form/rich-text-styles'
import HtmlContent from '@src/form-engine/HtmlContent'
import { isRichTextEmpty } from '@src/form-engine/rich-text-html'
import TemplateView from '@src/form-engine/TemplateView'
import type { Client } from '@src/types/client'
import type { FormTemplate } from '@src/types/form-template'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { getAddedFieldsTemplate } from '../client-view'
import ClientContactCard from './ClientContactCard'
import ClientLinksCard from './ClientLinksCard'

const SPACING = 3

// A Letter page is below `md`: the three cards stay side by side on paper.
const printThirdSx = (theme: Theme) => ({
  '@media print': { width: `calc((100% - ${theme.spacing(SPACING * 2)}) / 3)` },
})

interface ClientSummaryProps {
  client: Client
  /** The client template, for the fields the organism added; undefined while it loads. */
  template: FormTemplate | undefined
  /** Links without adding, removing nor opening them (print). */
  readOnly?: boolean
}

/** A client file's summary: type, pronoun and archived chips, contact, links, notes and the added fields. */
const ClientSummary = ({ client, template, readOnly }: ClientSummaryProps) => {
  const { t } = useTranslation()
  const choiceLabel = useClientChoiceLabel()
  const addedFieldsTemplate = useMemo(() => template && getAddedFieldsTemplate(template), [template])
  const { clientTypeId, pronoun, notes } = client.values
  const type = choiceLabel('clientTypeId', clientTypeId)
  const pronounLabel = choiceLabel('pronoun', pronoun)

  return (
    <>
      <Stack direction="row" spacing={1} sx={{ mt: -1.5, mb: 3, flexWrap: 'wrap' }}>
        {type && <Chip label={type} color="primary" variant="outlined" />}
        {pronounLabel && <Chip label={pronounLabel} variant="outlined" />}
        {client.isArchived && <Chip label={t('clients.view.archived')} color="warning" />}
      </Stack>
      <Grid container spacing={SPACING}>
        <Grid size={{ xs: 12, md: 4 }} sx={printThirdSx}>
          <ClientContactCard client={client} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }} sx={printThirdSx}>
          <ClientLinksCard clientId={client.id} readOnly={readOnly} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }} sx={printThirdSx}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h3" sx={{ mb: 1 }}>
                {t('clients.view.notes')}
              </Typography>
              {isRichTextEmpty(notes) ? (
                <Typography color="text.secondary">{t('common.notAvailable')}</Typography>
              ) : (
                <HtmlContent html={fromQuillHtml(notes)} sx={richTextContentSx} />
              )}
            </CardContent>
          </Card>
        </Grid>
        {addedFieldsTemplate && addedFieldsTemplate.grids.length > 0 && (
          <Grid size={12}>
            <Card>
              <CardContent>
                <Typography variant="h3" sx={{ mb: 2 }}>
                  {t('clients.view.otherInformation')}
                </Typography>
                <TemplateView template={addedFieldsTemplate} values={client.values} />
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
    </>
  )
}

export default ClientSummary
