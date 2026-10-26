import { useFieldError } from '@src/components/Form/useFieldError'
import { get, useFormState, type FieldError } from 'react-hook-form'
import { editorPath } from '../template-editor-schema'
import type { EditorForm } from './FormTemplateEditor-hooks'

/** The translated error of a list itself (too few choices), apart from its rows' own. */
export const useArrayError = (form: EditorForm, path: string) => {
  const { errors } = useFormState({ control: form.control, name: editorPath(path) })
  const error = get(errors, path) as (FieldError & { root?: FieldError }) | undefined
  return useFieldError(error?.root ?? (error?.message ? error : undefined))
}
