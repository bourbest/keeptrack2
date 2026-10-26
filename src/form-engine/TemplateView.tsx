import type { FieldValues } from '@src/types/field-value'
import type { FormTemplate } from '@src/types/form-template'
import TemplateFieldView from './TemplateFieldView'
import TemplateGrids from './TemplateGrids'

interface TemplateViewProps {
  template: FormTemplate
  /** Stored values, by field id. */
  values: FieldValues
  /**
   * Levels the template's titles go down in the document outline (a level-1 title is an `h2`): 2 under a card's `h3`.
   * Their look is unchanged.
   */
  headingOffset?: number
}

/** A document read-only, on the template's grids: for consultation and printing. */
const TemplateView = ({ template, values, headingOffset }: TemplateViewProps) => (
  <TemplateGrids
    template={template}
    renderField={(field) => <TemplateFieldView field={field} values={values} headingOffset={headingOffset} />}
  />
)

export default TemplateView
