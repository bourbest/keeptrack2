import { Box, Card, CardContent, Stack, Typography } from '@mui/material'
import TemplateView from '@src/form-engine/TemplateView'
import type { TemplateFormData } from '@src/form-engine/TemplateForm'
import type { FormTemplate } from '@src/types/form-template'
import { useTranslation } from 'react-i18next'
import type { getBenchSchema } from './bench-schema'

interface BenchResultProps {
  template: FormTemplate
  submitted: TemplateFormData<ReturnType<typeof getBenchSchema>> | undefined
}

/** The last submitted values: read-only view and JSON. */
const BenchResult = ({ template, submitted }: BenchResultProps) => {
  const { t } = useTranslation()

  if (!submitted) return <Typography color="text.secondary">{t('devFormEngine.noSubmission')}</Typography>

  return (
    <Stack spacing={2}>
      <Card variant="outlined" component="section" aria-label={t('devFormEngine.view')}>
        <CardContent>
          <Typography variant="h3" gutterBottom>
            {t('devFormEngine.view')} · {t(`enum.documentStatus.${submitted.status}`)}
          </Typography>
          <TemplateView template={template} values={submitted.values} headingOffset={2} />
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
  )
}

export default BenchResult
