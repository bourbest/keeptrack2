import { Stack } from '@mui/material'
import { useSaveDocument } from '@src/api/document-api'
import ControlledDateField from '@src/components/Form/ControlledDateField'
import ControlledToggleButtonGroup from '@src/components/Form/ControlledToggleButtonGroup'
import TemplateForm from '@src/form-engine/TemplateForm'
import { useLabel } from '@src/form-engine/useLabel'
import { DOCUMENT_STATUSES, type ClientDocument } from '@src/types/client-document'
import type { FormTemplate } from '@src/types/form-template'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { getDocumentSchema } from './document-schema'

interface DocumentFormProps {
  template: FormTemplate
  /** Omitted to create one. */
  document?: ClientDocument
  /** The client of a new document; null for a template without client link. */
  clientId: string | null
  /** Where Cancel and the save go, with the state that page had. */
  backPath: string
  backState: unknown
}

/** A document's entry: its status and date when the template asks for them, then the template's fields. */
const DocumentForm = ({ template, document, clientId, backPath, backState }: DocumentFormProps) => {
  const { t } = useTranslation()
  const label = useLabel()
  const navigate = useNavigate()
  const { mutateAsync: saveDocument } = useSaveDocument()
  const schema = useMemo(() => getDocumentSchema(template), [template])
  const extraValues = useMemo(
    () => document && { status: document.status, documentDate: document.documentDate },
    [document],
  )
  const statusOptions = DOCUMENT_STATUSES.map((status) => ({
    value: status,
    label: t(`enum.documentStatus.${status}`),
  }))
  const isDateEntered = template.documentDate === 'entered'

  return (
    <TemplateForm
      template={template}
      values={document?.values}
      extraSchema={schema}
      extraValues={extraValues}
      confirmLeave
      stickyActions
      onCancel={() => void navigate(backPath, { state: backState })}
      renderExtra={({ control }) =>
        (template.usesDraft || isDateEntered) && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} sx={{ alignItems: { sm: 'flex-end' }, mb: 1 }}>
            {isDateEntered && (
              <ControlledDateField
                control={control}
                name="documentDate"
                label={label(template.documentDateLabels) || t('documents.date')}
                required
                sx={{ width: { sm: 220 } }}
              />
            )}
            {template.usesDraft && (
              <ControlledToggleButtonGroup
                control={control}
                name="status"
                label={t('documents.status')}
                options={statusOptions}
              />
            )}
          </Stack>
        )
      }
      onSubmit={async ({ status, documentDate, values }) => {
        await saveDocument(
          document
            ? { ...document, status, documentDate, values }
            : { formId: template.id, clientId, status, documentDate, values, isArchived: false },
        )
        await navigate(backPath, { replace: true, state: backState })
      }}
    />
  )
}

export default DocumentForm
