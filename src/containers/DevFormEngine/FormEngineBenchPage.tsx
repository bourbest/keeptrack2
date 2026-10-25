import { Grid, MenuItem, Skeleton, TextField } from '@mui/material'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import ControlledSelect from '@src/components/Form/ControlledSelect'
import PageContainer from '@src/components/Layout/PageContainer'
import TemplateForm, { type TemplateFormData } from '@src/form-engine/TemplateForm'
import { DOCUMENT_STATUSES } from '@src/types/client-document'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import BenchResult from './components/BenchResult'
import { getBenchSchema } from './components/bench-schema'
import { useBenchTemplate } from './FormEngineBenchPage-hooks'

type BenchData = TemplateFormData<ReturnType<typeof getBenchSchema>>

/** Dev only: renders any template with the engine, without writing anything. Base of the editor's preview (step 8). */
const FormEngineBenchPage = () => {
  const { t } = useTranslation()
  const { templates, template, isPending, error, select } = useBenchTemplate()
  const [submitted, setSubmitted] = useState<{ templateId: string; data: BenchData }>()
  const benchSchema = useMemo(() => template && getBenchSchema(template), [template])
  const statusOptions = DOCUMENT_STATUSES.map((status) => ({
    value: status,
    label: t(`enum.documentStatus.${status}`),
  }))

  return (
    <PageContainer title={t('devFormEngine.title')} subtitle={t('devFormEngine.subtitle')}>
      {error && <ErrorAlert error={error} />}
      {isPending && <Skeleton variant="rounded" height={400} />}
      {template && benchSchema && (
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, lg: 7 }}>
            <TextField
              select
              fullWidth
              label={t('devFormEngine.template')}
              value={template.id}
              onChange={(event) => select(event.target.value)}
              sx={{ mb: 3 }}
            >
              {templates.map((item) => (
                <MenuItem key={item.id} value={item.id}>
                  {item.name}
                </MenuItem>
              ))}
            </TextField>
            <TemplateForm
              key={template.id}
              template={template}
              extraSchema={benchSchema}
              renderExtra={({ control }) =>
                template.usesDraft && (
                  <ControlledSelect
                    control={control}
                    name="status"
                    label={t('devFormEngine.status')}
                    options={statusOptions}
                  />
                )
              }
              submitLabel={t('devFormEngine.submit')}
              successMessage={false}
              onSubmit={(data) => setSubmitted({ templateId: template.id, data })}
            />
          </Grid>
          <Grid size={{ xs: 12, lg: 5 }}>
            <BenchResult
              template={template}
              submitted={submitted?.templateId === template.id ? submitted.data : undefined}
            />
          </Grid>
        </Grid>
      )}
    </PageContainer>
  )
}

export default FormEngineBenchPage
