import { Box } from '@mui/material'
import { useSaveFormTemplate } from '@src/api/form-template-api'
import FormContainer from '@src/components/Form/FormContainer'
import { useBackPath } from '@src/hooks/useBackPath'
import type { Unsaved } from '@src/types/common'
import type { FormTemplate } from '@src/types/form-template'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { formTemplatePaths } from '../form-template-paths'
import { templateEditorSchema, type TemplateEditorValues } from '../template-editor-schema'
import EditorHeader from './EditorHeader'
import EditorFieldsTab from './EditorFieldsTab'
import { useEditorSelection, useEditorTabs } from './FormTemplateEditor-hooks'
import TemplatePreview from './TemplatePreview'
import TemplateProperties from './TemplateProperties'

const toEditorValues = ({
  name,
  clientLink,
  usesDraft,
  documentDate,
  documentDateLabels,
  grids,
}: FormTemplate | Unsaved<FormTemplate>): TemplateEditorValues => ({
  name,
  clientLink,
  usesDraft,
  documentDate,
  documentDateLabels,
  grids,
})

/**
 * The whole template in one form: name in the header, sections and fields, properties. The preview renders outside the
 * form (a form inside a form would submit both).
 */
const FormTemplateEditor = ({ template }: { template: FormTemplate | Unsaved<FormTemplate> }) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { backPath, backState } = useBackPath(formTemplatePaths.list())
  const { mutateAsync: saveTemplate } = useSaveFormTemplate()
  const selection = useEditorSelection()
  const { tab, changeTab, preview, revealError } = useEditorTabs(template, selection.select)

  return (
    <Box sx={{ maxWidth: 1600, mx: 'auto', p: { xs: 2, md: 3 } }}>
      <FormContainer
        schema={templateEditorSchema}
        defaultValues={toEditorValues(template)}
        confirmLeave
        hideActions
        successMessage={t('formTemplates.editor.saved')}
        onInvalid={revealError}
        onSubmit={async (values: TemplateEditorValues) => {
          await saveTemplate({ ...template, ...values })
          await navigate(backPath, { state: backState })
        }}
      >
        {(form) => (
          <>
            <EditorHeader
              form={form}
              tab={tab}
              onTabChange={(next) => changeTab(next, form)}
              backPath={backPath}
              backState={backState}
            />
            {tab === 'fields' && <EditorFieldsTab form={form} selection={selection} />}
            {tab === 'properties' && <TemplateProperties form={form} isSystem={template.isSystem} />}
          </>
        )}
      </FormContainer>
      {tab === 'preview' && preview && <TemplatePreview template={preview} />}
    </Box>
  )
}

export default FormTemplateEditor
