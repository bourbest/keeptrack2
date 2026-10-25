import type { ParagraphField } from '@src/types/form-template'
import HtmlContent from './HtmlContent'
import { useLabel } from './useLabel'

/** A paragraph's label is HTML. */
const TemplateParagraph = ({ field }: { field: ParagraphField }) => {
  const label = useLabel()
  return <HtmlContent html={label(field.labels)} sx={{ typography: 'body1' }} />
}

export default TemplateParagraph
