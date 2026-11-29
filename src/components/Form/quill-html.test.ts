// @vitest-environment jsdom
import { Editor } from '@tiptap/react'
import { afterEach, describe, expect, it } from 'vitest'
import { fromQuillHtml } from './quill-html'
import { richTextExtensions } from './rich-text-extensions'

// Quill 1.3 HTML as the old toolbar stored it (spike: doc/plan/step-3-spike-rich-text.md).
const quillFixtures: { name: string; html: string; expected?: string }[] = [
  {
    name: 'inline',
    html: '<p>Texte <strong>gras</strong>, <em>italique</em>, <u>souligné</u>, <s>barré</s> et <strong><em>gras italique</em></strong>.</p>',
  },
  {
    name: 'nested ul',
    html: '<ul><li>Un</li><li class="ql-indent-1">Un.a</li><li class="ql-indent-2">Un.a.i</li><li class="ql-indent-1">Un.b</li><li>Deux</li></ul>',
    expected:
      '<ul><li><p>Un</p><ul><li><p>Un.a</p><ul><li><p>Un.a.i</p></li></ul></li><li><p>Un.b</p></li></ul></li><li><p>Deux</p></li></ul>',
  },
  {
    name: 'nested ol',
    html: '<ol><li>Premier</li><li class="ql-indent-1">Sous-point</li><li>Second</li></ol>',
    expected: '<ol><li><p>Premier</p><ol><li><p>Sous-point</p></li></ol></li><li><p>Second</p></li></ol>',
  },
  { name: 'ol then ul', html: '<ol><li>Étape</li></ol><ul><li>Puce</li></ul>' },
  {
    name: 'indented paragraphs',
    html: '<p>Normal</p><p class="ql-indent-1">Retrait 1</p><p class="ql-indent-3">Retrait 3</p>',
    expected: '<p>Normal</p><p class="ql-indent-1">Retrait 1</p><p class="ql-indent-3">Retrait 3</p>',
  },
  {
    name: 'link',
    html: '<p>Voir <a href="https://example.org/a?b=1" rel="noopener noreferrer" target="_blank">le site</a>.</p>',
  },
  {
    name: 'blank lines',
    html: '<p>Avant</p><p><br></p><p><br></p><p>Après</p>',
    expected: '<p>Avant</p><p><br></p><p><br></p><p>Après</p>',
  },
  {
    name: 'pasted outside the toolbar',
    html: '<h1>Titre collé</h1><p><span style="color: rgb(230, 0, 0);">rouge</span> <span class="ql-size-large">grand</span></p><blockquote>citation</blockquote>',
    expected: '<p>Titre collé</p><p>rouge grand</p><p>citation</p>',
  },
  {
    name: 'pasted code and rule',
    html: '<pre><code>x</code></pre><hr><p>fin</p>',
    expected: '<p>x</p><p>fin</p>',
  },
  {
    name: 'XSS',
    html: '<p>ok<img src=x onerror="alert(1)"></p><p><a href="javascript:alert(2)">js</a></p>',
    expected: '<p>ok</p><p>js</p>',
  },
]

const editors: Editor[] = []
afterEach(() => editors.splice(0).forEach((editor) => editor.destroy()))

const load = (html: string) => {
  const editor = new Editor({ extensions: richTextExtensions, content: fromQuillHtml(html) })
  editors.push(editor)
  return editor.getHTML()
}

/** Text of each block with its depth: what must survive the conversion. */
const outline = (html: string) => {
  const doc = new DOMParser().parseFromString(fromQuillHtml(html), 'text/html')
  const lines: string[] = []
  const walk = (node: Element, depth: number) => {
    for (const child of Array.from(node.children)) {
      if (child.tagName === 'LI') lines.push(`${depth}:${child.tagName}:${child.firstChild?.textContent ?? ''}`)
      walk(child, child.tagName === 'UL' || child.tagName === 'OL' ? depth + 1 : depth)
    }
  }
  walk(doc.body, 0)
  return lines
}

describe('Quill 1 HTML in Tiptap', () => {
  it.each(quillFixtures)('$name is stable after a round trip', ({ html, expected }) => {
    const once = load(html)
    expect(load(once)).toBe(once)
    if (expected) expect(once).toBe(expected)
  })

  it.each(quillFixtures)('$name keeps its text', ({ html }) => {
    const textOf = (value: string) => new DOMParser().parseFromString(value, 'text/html').body.textContent
    expect(textOf(load(html))).toBe(
      textOf(html.replace(/<h1>|<blockquote>/g, '').replace(/<\/h1>|<\/blockquote>/g, '')),
    )
  })

  it('nests flat Quill lists by indent', () => {
    expect(outline(quillFixtures[1].html)).toEqual(['1:LI:Un', '2:LI:Un.a', '3:LI:Un.a.i', '2:LI:Un.b', '1:LI:Deux'])
  })

  // Read-only views render `fromQuillHtml` raw: no indent class may be left on the nested items.
  it('removes the indent classes, and the emptied class attribute, from the nested items', () => {
    expect(fromQuillHtml(quillFixtures[1].html)).toBe(
      '<ul><li>Un<ul><li>Un.a<ul><li>Un.a.i</li></ul></li><li>Un.b</li></ul></li><li>Deux</li></ul>',
    )
  })

  it('keeps the other classes of an indented item', () => {
    expect(fromQuillHtml('<ul><li>Un</li><li class="ql-indent-1 other">Un.a</li></ul>')).toBe(
      '<ul><li>Un<ul><li class="other">Un.a</li></ul></li></ul>',
    )
  })

  it('indents a paragraph with Tab and outdents it with Shift-Tab', () => {
    const editor = new Editor({ extensions: richTextExtensions, content: '<p>Texte</p>' })
    editors.push(editor)
    editor.commands.keyboardShortcut('Tab')
    expect(editor.getHTML()).toBe('<p class="ql-indent-1">Texte</p>')
    editor.commands.keyboardShortcut('Shift-Tab')
    expect(editor.getHTML()).toBe('<p>Texte</p>')
  })

  it('leaves HTML without Quill indents untouched', () => {
    expect(fromQuillHtml(quillFixtures[0].html)).toBe(quillFixtures[0].html)
  })

  it('returns HTML without Quill indents as is, not re-serialized', () => {
    expect(fromQuillHtml('<p>a<br/>b &amp; c</p>')).toBe('<p>a<br/>b &amp; c</p>')
  })

  it('opens an item to host the nesting when the first item is already indented', () => {
    expect(fromQuillHtml('<ul><li class="ql-indent-1">A</li></ul>')).toBe('<ul><li><ul><li>A</li></ul></li></ul>')
  })

  it('reads indents of several digits and leaves classes that only look like an indent', () => {
    const html = '<ul><li class="ql-indent-1x">A</li><li class="my-ql-indent-1">B</li></ul><p class="ql-indent-1">C</p>'
    expect(fromQuillHtml(html)).toBe(html)
    const deep = fromQuillHtml('<ul><li class="ql-indent-10">A</li></ul>')
    expect(deep.match(/<ul>/g)).toHaveLength(11)
  })
})
