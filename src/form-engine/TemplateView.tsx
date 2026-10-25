import type { FieldValues } from '@src/types/field-value'
import type { FormTemplate } from '@src/types/form-template'
import TemplateFieldView from './TemplateFieldView'
import TemplateGrids from './TemplateGrids'

interface TemplateViewProps {
  template: FormTemplate
  /** Stored values, by field id. */
  values: FieldValues
}

/** A document read-only, on the template's grids: for consultation and printing. */
const TemplateView = ({ template, values }: TemplateViewProps) => (
  <TemplateGrids template={template} renderField={(field) => <TemplateFieldView field={field} values={values} />} />
)

export default TemplateView
