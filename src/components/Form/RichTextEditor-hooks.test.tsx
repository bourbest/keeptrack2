// @vitest-environment jsdom
import type { Editor } from '@tiptap/react'
import { act, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useRichTextEditor } from './RichTextEditor-hooks'

// @ts-expect-error React's act flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true
let root: Root | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

/**
 * A rich text as Quill 1 stored it (doc/plan/step-15.md, 15.5): empty lines as `<p><br></p>`, bold, italic, underline,
 * nested marks, tabs at the start of a paragraph and inside it, two spaces in a row. Its editor kept them all.
 */
const QUILL_TEXT =
  '<p><strong>Résumé de la rencontre</strong></p><p><br></p>' +
  '<p>\tPremier point  avec <em>italique</em>, <u>souligné</u> et <strong><u>les deux</u></strong>.</p>' +
  '<p>\t\tSous-point :\tdétail.</p><p><br></p><p>Fin.</p>'

const render = (value: string, onChange = vi.fn()) => {
  let editor: Editor | undefined
  const expose = (instance: Editor) => {
    editor = instance
  }
  const Probe = ({ html }: { html: string }) => {
    const instance = useRichTextEditor({
      value: html,
      onChange,
      onBlur: () => {},
      inputRef: () => {},
      label: 'Compte rendu',
    })
    useEffect(() => expose(instance), [instance])
    return null
  }
  root = createRoot(document.body.appendChild(document.createElement('div')))
  act(() => root!.render(<Probe html={value} />))
  return {
    editor: () => editor!,
    rerender: (html: string) => act(() => root!.render(<Probe html={html} />)),
  }
}

describe('useRichTextEditor', () => {
  it('opens a Quill text without losing its formatting nor its white space', () => {
    const { editor } = render(QUILL_TEXT)

    expect(editor().getHTML()).toBe(QUILL_TEXT)
  })

  it('loads a Quill text set from outside the same way', () => {
    const { editor, rerender } = render('')

    rerender(QUILL_TEXT)

    expect(editor().getHTML()).toBe(QUILL_TEXT)
  })

  it('opens the raw line break of a plain text (legacy client notes) as a line break', () => {
    const { editor } = render('Première ligne\nDeuxième ligne')

    expect(editor().getHTML()).toBe('<p>Première ligne<br>Deuxième ligne</p>')
  })

  it('emits the Quill text edited with its formatting and its white space kept', () => {
    const onChange = vi.fn()
    const { editor } = render(QUILL_TEXT, onChange)

    act(() => {
      editor().chain().focus('end').insertContent('X').run()
    })

    expect(onChange).toHaveBeenLastCalledWith(QUILL_TEXT.replace('<p>Fin.</p>', '<p>Fin.X</p>'))
  })
})
