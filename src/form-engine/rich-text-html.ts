/** True when a rich text holds no text: `''`, or Quill's empty `<p><br></p>`. */
export const isRichTextEmpty = (html: string | null | undefined) =>
  !html ||
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim() === ''
