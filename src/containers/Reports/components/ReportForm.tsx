import { useGenerateReport } from '@src/api/report-api'
import ControlledCheckbox from '@src/components/Form/ControlledCheckbox'
import ControlledDateField from '@src/components/Form/ControlledDateField'
import ControlledSelect from '@src/components/Form/ControlledSelect'
import FieldGrid, { FULL_ROW } from '@src/components/Form/FieldGrid'
import FormContainer from '@src/components/Form/FormContainer'
import FormSection from '@src/components/Form/FormSection'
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
    <FormSection>
      <FieldGrid>
        <ControlledSelect
          control={form.control}
          name="formTemplateId"
          label={t('reports.template')}
          options={templates.map((template) => ({ value: template.id, label: template.name }))}
          required
          sx={FULL_ROW}
        />
        <ControlledDateField control={form.control} name="fromDate" label={t('reports.fromDate')} required />
        <ControlledDateField control={form.control} name="toDate" label={t('reports.toDate')} min={fromDate} required />
      </FieldGrid>
      <ControlledCheckbox
        control={form.control}
        name="excludeIncompleteDocuments"
        label={t('reports.excludeDrafts')}
        helperText={t('reports.excludeDraftsHelp')}
      />
    </FormSection>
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
