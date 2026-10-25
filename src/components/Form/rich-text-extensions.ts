import { Extension, type Editor } from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'

const MAX_INDENT = 8

/** Sinks or lifts a list item; shifts a paragraph's indent otherwise. */
export const shiftIndent = (editor: Editor, delta: 1 | -1) => {
  if (editor.isActive('listItem'))
    return delta > 0 ? editor.commands.sinkListItem('listItem') : editor.commands.liftListItem('listItem')
  const indent = (editor.getAttributes('paragraph').indent as number | undefined) ?? 0
  return editor.commands.updateAttributes('paragraph', { indent: Math.min(MAX_INDENT, Math.max(0, indent + delta)) })
}

/** Quill's paragraph indent, kept as its `ql-indent-N` class so stored HTML keeps the same shape. */
const ParagraphIndent = Extension.create({
  name: 'paragraphIndent',
  addGlobalAttributes: () => [
    {
      types: ['paragraph'],
      attributes: {
        indent: {
          default: 0,
          parseHTML: (element) => Number(/ql-indent-(\d+)/.exec(element.className)?.[1] ?? 0),
          renderHTML: (attributes) => (attributes.indent ? { class: `ql-indent-${attributes.indent}` } : {}),
        },
      },
    },
  ],
  addKeyboardShortcuts() {
    return { Tab: () => shiftIndent(this.editor, 1), 'Shift-Tab': () => shiftIndent(this.editor, -1) }
  },
})

/** The old Quill toolbar's formats only: what is pasted outside them loses its formatting, not its text. */
export const richTextExtensions = [
  StarterKit.configure({
    heading: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    link: { openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto'] },
  }),
  ParagraphIndent,
]
