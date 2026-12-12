import { useEditor } from '@tiptap/react'
import { useEffect, useMemo, useRef } from 'react'
import { fromQuillHtml } from './quill-html'
import { richTextExtensions } from './rich-text-extensions'

/**
 * Tabs and repeated spaces kept as typed, as Quill kept them (its editor shows white space as is, like Tiptap's): the
 * default parsing collapses them, and the first edit of a legacy text would lose its indents.
 */
const parseOptions = { preserveWhitespace: true } as const

export interface RichTextEditorOptions {
  value: string
  onChange: (html: string) => void
  onBlur: () => void
  /** Receives `{ focus }`, for react-hook-form to focus the field on error. */
  inputRef: (instance: { focus: () => void }) => void
  label: string
  disabled?: boolean
  invalid?: boolean
  /** `id` of the error or helper text under the editor. */
  describedBy?: string
}

/**
 * A Tiptap editor bound to an HTML value. It emits `''` when it holds no text, and only on user edits: an untouched
 * Quill value stays as stored. A value changed from outside (form reset) is loaded again.
 */
export const useRichTextEditor = ({
  value,
  onChange,
  onBlur,
  inputRef,
  label,
  disabled,
  invalid,
  describedBy,
}: RichTextEditorOptions) => {
  const emittedRef = useRef(value)
  // Stable: a new object would make Tiptap update the editor's options on every render.
  const editorProps = useMemo(
    () => ({
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        'aria-invalid': String(!!invalid),
        ...(describedBy && { 'aria-describedby': describedBy }),
      },
    }),
    [label, invalid, describedBy],
  )
  const editor = useEditor({
    extensions: richTextExtensions,
    content: fromQuillHtml(value),
    parseOptions,
    editable: !disabled,
    editorProps,
    onUpdate: ({ editor: e }) => {
      emittedRef.current = e.getText().trim() === '' ? '' : e.getHTML()
      onChange(emittedRef.current)
    },
    onBlur,
  })

  useEffect(() => {
    if (value === emittedRef.current) return
    emittedRef.current = value
    editor.commands.setContent(fromQuillHtml(value), { emitUpdate: false, parseOptions })
  }, [editor, value])

  useEffect(() => editor.setEditable(!disabled, false), [editor, disabled])

  useEffect(() => inputRef({ focus: () => editor.commands.focus() }), [editor, inputRef])

  return editor
}
