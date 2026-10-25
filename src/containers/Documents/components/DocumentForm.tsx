import { Stack } from '@mui/material'
import { useSaveDocument } from '@src/api/document-api'
import ControlledClientSearch from '@src/components/Client/ControlledClientSearch'
import ControlledDateField from '@src/components/Form/ControlledDateField'
import ControlledToggleButtonGroup from '@src/components/Form/ControlledToggleButtonGroup'
import TemplateForm from '@src/form-engine/TemplateForm'
import { useLabel } from '@src/form-engine/useLabel'
import { DOCUMENT_STATUSES, type ClientDocument } from '@src/types/client-document'
import type { FormTemplate } from '@src/types/form-template'
import { useMemo } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { getDocumentSchema } from './document-schema'
import SelectedClientAddress from './SelectedClientAddress'

interface DocumentFormProps {
  template: FormTemplate
  /** Omitted to create one. */
  document?: ClientDocument
  /** The client of a new document; null for a template without client link, or when the form chooses it. */
  clientId: string | null
  /** Quick entry: the client is chosen in the form, for a template linked to a client. */
  choosesClient?: boolean
  /** After the save and its toast: the caller navigates, or starts a new entry. */
  onSaved: () => Promise<unknown> | void
  onCancel: (form: UseFormReturn) => void
  /** Defaults to "Cancel". */
  cancelLabel?: string
}

/** A document's entry: its client, status and date when the form asks for them, then the template's fields. */
const DocumentForm = ({
  template,
  document,
  clientId,
  choosesClient = false,
  onSaved,
  onCancel,
  cancelLabel,
}: DocumentFormProps) => {
  const { t } = useTranslation()
  const label = useLabel()
  const { mutateAsync: saveDocument } = useSaveDocument()
  const schema = useMemo(() => getDocumentSchema(template, choosesClient), [template, choosesClient])
  const extraValues = useMemo(
    () => document && { client: null, status: document.status, documentDate: document.documentDate },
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
      onCancel={onCancel}
      cancelLabel={cancelLabel}
      renderExtra={({ control }) => (
        <>
          {choosesClient && (
            <Stack spacing={1} sx={{ maxWidth: { sm: 480 } }}>
              <ControlledClientSearch control={control} name="client" label={t('documents.client')} />
              <SelectedClientAddress control={control} name="client" />
            </Stack>
          )}
          {(template.usesDraft || isDateEntered) && (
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
          )}
        </>
      )}
      onSubmit={async ({ client, status, documentDate, values }) => {
        await saveDocument(
          document
            ? { ...document, status, documentDate, values }
            : {
                formId: template.id,
                clientId: client?.id ?? clientId,
                status,
                documentDate,
                values,
                isArchived: false,
              },
        )
        await onSaved()
      }}
    />
  )
}

export default DocumentForm
