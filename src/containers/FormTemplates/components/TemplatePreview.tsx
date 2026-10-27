import { Alert, Box, Card, CardContent, Grid, Stack, Typography } from '@mui/material'
import TemplateForm from '@src/form-engine/TemplateForm'
import type { TemplateFormValues } from '@src/form-engine/template-schema'
import TemplateView from '@src/form-engine/TemplateView'
import type { FieldValues } from '@src/types/field-value'
import type { FormTemplate } from '@src/types/form-template'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * The template as a document form, with the engine's validation; a submit shows the values (read-only view and JSON)
 * and saves nothing. A snapshot taken when the tab opens.
 */
const TemplatePreview = ({ template }: { template: FormTemplate }) => {
  const { t } = useTranslation()
  const [submitted, setSubmitted] = useState<FieldValues>()

  return (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, lg: 7 }}>
        <Stack spacing={2}>
          <Alert severity="info">{t('formTemplates.preview.hint')}</Alert>
          <TemplateForm
            template={template}
            submitLabel={t('formTemplates.preview.submit')}
            successMessage={false}
            onSubmit={(data: TemplateFormValues) => setSubmitted(data.values)}
          />
        </Stack>
      </Grid>
      <Grid size={{ xs: 12, lg: 5 }}>
        {submitted ? (
          <Stack spacing={2}>
            <Card variant="outlined" component="section" aria-label={t('formTemplates.preview.view')}>
              <CardContent>
                <Typography variant="h3" gutterBottom>
                  {t('formTemplates.preview.view')}
                </Typography>
                <TemplateView template={template} values={submitted} headingOffset={2} />
              </CardContent>
            </Card>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="h3" gutterBottom>
                  JSON
                </Typography>
                <Box component="pre" sx={{ m: 0, typography: 'body2', fontFamily: 'monospace', overflowX: 'auto' }}>
                  {JSON.stringify(submitted, null, 2)}
                </Box>
              </CardContent>
            </Card>
          </Stack>
        ) : (
          <Typography color="text.secondary">{t('formTemplates.preview.noSubmission')}</Typography>
        )}
      </Grid>
    </Grid>
  )
}

export default TemplatePreview
