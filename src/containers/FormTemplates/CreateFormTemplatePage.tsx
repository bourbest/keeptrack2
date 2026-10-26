import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import FormTemplateEditor from './components/FormTemplateEditor'
import { newTemplate } from './template-editor'

/** The editor on the old app's new template; its name is taken in the language of the moment. */
const CreateFormTemplatePage = () => {
  const { t } = useTranslation()
  const [template] = useState(() => newTemplate(t('formTemplates.editor.newName')))

  return <FormTemplateEditor template={template} />
}

export default CreateFormTemplatePage
