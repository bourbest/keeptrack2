import { Box, type BoxProps } from '@mui/material'
import { sanitizeHtml } from './sanitize-html'

type HtmlContentProps = Omit<BoxProps, 'children' | 'dangerouslySetInnerHTML'> & { html: string }

/** Stored HTML (rich text, paragraph labels), sanitized: the only place the engine injects HTML. */
const HtmlContent = ({ html, ...props }: HtmlContentProps) => (
  // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- sanitized by DOMPurify
  <Box {...props} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />
)

export default HtmlContent
