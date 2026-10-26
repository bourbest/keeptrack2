import { useGridsValidation, type EditorForm, type useEditorSelection } from './FormTemplateEditor-hooks'

interface EditorFieldsTabProps {
  form: EditorForm
  selection: ReturnType<typeof useEditorSelection>
}

/** Palette, canvas and attributes of the selected node (step 8.5). */
const EditorFieldsTab = ({ form }: EditorFieldsTabProps) => {
  useGridsValidation(form)
  return null
}

export default EditorFieldsTab
