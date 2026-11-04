import { convert } from 'html-to-text'

const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((selector) => ({ selector, options: { uppercase: false } }))

/**
 * A rich text value (HTML: Quill's `ql-indent-N` paragraphs or the new editor's nested lists) as the plain text of a
 * spreadsheet cell: one line per block, list items prefixed, entities decoded, links without their address, images
 * left out. The old report wrote the HTML, tags included (backend.md [3]).
 */
export const htmlToText = (html: string) =>
  convert(html, {
    wordwrap: false,
    selectors: [
      ...HEADINGS,
      { selector: 'a', options: { ignoreHref: true } },
      { selector: 'img', format: 'skip' },
      { selector: 'p', options: { leadingLineBreaks: 1, trailingLineBreaks: 1 } },
    ],
  }).trim()
