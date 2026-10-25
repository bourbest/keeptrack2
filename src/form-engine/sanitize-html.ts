import purify from 'dompurify'

/** Stored HTML (rich text, paragraph labels) is never trusted: sanitize it before `dangerouslySetInnerHTML`. */
export const sanitizeHtml = (html: string) => purify.sanitize(html)
