import { Grid, Paper } from '@mui/material'
import { useGenerateReport } from '@src/api/report-api'
import ControlledCheckbox from '@src/components/Form/ControlledCheckbox'
import ControlledDateField from '@src/components/Form/ControlledDateField'
import ControlledSelect from '@src/components/Form/ControlledSelect'
import FormContainer from '@src/components/Form/FormContainer'
import { useDependentValidation } from '@src/components/Form/useDependentValidation'
import type { FormTemplate } from '@src/types/form-template'
import { useWatch, type UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { reportSchema, type ReportSchemaType } from './report-schema'

interface ReportFieldsProps {
  form: UseFormReturn<ReportSchemaType>
  templates: readonly FormTemplate[]
}

const ReportFields = ({ form, templates }: ReportFieldsProps) => {
  const { t } = useTranslation()
  const fromDate = useWatch({ control: form.control, name: 'fromDate' })
  useDependentValidation(form, 'fromDate', 'toDate')

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Grid container spacing={2}>
        <Grid size={12}>
          <ControlledSelect
            control={form.control}
            name="formTemplateId"
            label={t('reports.template')}
            options={templates.map((template) => ({ value: template.id, label: template.name }))}
            required
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ControlledDateField
            control={form.control}
            name="fromDate"
            label={t('reports.fromDate')}
            required
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ControlledDateField
            control={form.control}
            name="toDate"
            label={t('reports.toDate')}
            min={fromDate}
            required
            fullWidth
          />
        </Grid>
        <Grid size={12}>
          <ControlledCheckbox
            control={form.control}
            name="excludeIncompleteDocuments"
            label={t('reports.excludeDrafts')}
            helperText={t('reports.excludeDraftsHelp')}
          />
        </Grid>
      </Grid>
    </Paper>
  )
}

interface ReportFormProps {
  /** The templates offered (`reportTemplates`). */
  templates: readonly FormTemplate[]
}

/** Downloads the report; the form stays filled for the next one. A server error shows above the button. */
const ReportForm = ({ templates }: ReportFormProps) => {
  const { t } = useTranslation()
  const { mutateAsync: generateReport } = useGenerateReport()

  return (
    <FormContainer
      schema={reportSchema}
      submitLabel={t('reports.generate')}
      successMessage={false}
      onSubmit={async ({ formTemplateId, fromDate, toDate, excludeIncompleteDocuments }) => {
        const template = templates.find((candidate) => candidate.id === formTemplateId)
        await generateReport({
          formTemplateId,
          fromDate,
          toDate,
          excludeIncompleteDocuments,
          templateName: template?.name ?? formTemplateId,
        })
      }}
    >
      {(form) => <ReportFields form={form} templates={templates} />}
    </FormContainer>
  )
}

export default ReportForm
