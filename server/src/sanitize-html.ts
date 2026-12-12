import { effectiveNodes, getPath, setPath, type StoredNode } from '@keeptrack/shared/document-validation'
import sanitize from 'sanitize-html'

// Stored HTML (paragraph labels of a template; rich text values of a client file and of a document) is sanitized on
// write. The frontend sanitizes again on display (`src/form-engine/sanitize-html.ts`, DOMPurify's
// defaults): the same idea, an allowlist of plain formatting. What the editors write is kept: Quill's `ql-indent-N`
// classes, links, lists, line breaks.

const OPTIONS: sanitize.IOptions = {
  // Formatting and structure only: no script, style, form, media, iframe…
  allowedTags: sanitize.defaults.allowedTags,
  allowedAttributes: { a: ['href', 'name', 'target', 'rel'], ol: ['start', 'type'], '*': ['class'] },
  // The rich text editor's link protocols.
  allowedSchemes: ['http', 'https', 'mailto'],
  allowProtocolRelative: false,
}

/** sanitize-html writes `<br />`; the editors and browsers write `<br>`: the stored shape stays the same. */
const VOID_TAG = /<(br|hr|col)((?: [^<>]*)?) \/>/g

/** HTML without anything that can run or load: event attributes, `javascript:` links, scripts, styles, frames. */
export const sanitizeHtml = (html: string) => sanitize(html, OPTIONS).replaceAll(VOID_TAG, '<$1$2>')

/** A template's `rich-text` values (by node id, dotted ids as paths; a repeated id by its last node) sanitized. */
export const sanitizeRichTextValues = <T extends Record<string, unknown>>(
  fields: readonly StoredNode[],
  values: T,
): T => {
  const sanitized = structuredClone(values)
  for (const node of effectiveNodes(fields)) {
    const value = node.controlType === 'rich-text' ? getPath(values, node.id) : undefined
    if (typeof value === 'string') setPath(sanitized, node.id, sanitizeHtml(value))
  }
  return sanitized
}
