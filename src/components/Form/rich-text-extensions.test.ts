// @vitest-environment jsdom
import { Editor } from '@tiptap/react'
import { afterEach, describe, expect, it } from 'vitest'
import { richTextExtensions, shiftIndent } from './rich-text-extensions'

const editors: Editor[] = []
afterEach(() => editors.splice(0).forEach((editor) => editor.destroy()))

const create = (content: string) => {
  const editor = new Editor({ extensions: richTextExtensions, content })
  editors.push(editor)
  return editor
}

const list = '<ul><li><p>Un</p></li><li><p>Deux</p></li></ul>'

describe('shiftIndent', () => {
  it('sinks the list item under the cursor, and lifts it back', () => {
    const editor = create(list)
    let pos = 0
    editor.state.doc.descendants((node, at) => {
      if (node.text === 'Deux') pos = at + 1
    })
    editor.commands.setTextSelection(pos)
    expect(shiftIndent(editor, 1)).toBe(true)
    expect(editor.getHTML()).toBe('<ul><li><p>Un</p><ul><li><p>Deux</p></li></ul></li></ul><p></p>')
    expect(shiftIndent(editor, -1)).toBe(true)
    expect(editor.getHTML()).toBe(list + '<p></p>')
  })

  it('shifts a paragraph one level at a time from its current indent', () => {
    const editor = create('<p class="ql-indent-2">Texte</p>')
    shiftIndent(editor, 1)
    expect(editor.getHTML()).toBe('<p class="ql-indent-3">Texte</p>')
    shiftIndent(editor, -1)
    shiftIndent(editor, -1)
    expect(editor.getHTML()).toBe('<p class="ql-indent-1">Texte</p>')
  })

  it('stops at 8 and at 0', () => {
    const editor = create('<p class="ql-indent-8">Texte</p>')
    shiftIndent(editor, 1)
    expect(editor.getHTML()).toBe('<p class="ql-indent-8">Texte</p>')
    const plain = create('<p>Texte</p>')
    shiftIndent(plain, -1)
    expect(plain.getHTML()).toBe('<p>Texte</p>')
  })
})

describe('richTextExtensions', () => {
  it('reads Quill paragraph indents of several digits', () => {
    expect(create('<p class="ql-indent-10">Texte</p>').getHTML()).toBe('<p class="ql-indent-10">Texte</p>')
  })

  it('names its paragraph indent extension', () => {
    expect(create('<p>Texte</p>').extensionManager.extensions.map((e) => e.name)).toContain('paragraphIndent')
  })

  it('opens links on demand only, and turns typed urls into links', () => {
    const link = create('<p>Texte</p>').extensionManager.extensions.find((e) => e.name === 'link')
    expect(link?.options).toMatchObject({ openOnClick: false, autolink: true })
  })
})
