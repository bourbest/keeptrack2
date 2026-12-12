import { describe, expect, it } from 'vitest'
import { sanitizeHtml, sanitizeRichTextValues } from './sanitize-html'

describe('sanitizeHtml', () => {
  // What the editors write (Tiptap, and Quill's HTML in production) stays as it is.
  it.each([
    '<p>Texte <strong>gras</strong>, <em>italique</em>, <u>souligné</u>, <s>barré</s>.</p>',
    '<p>Avant</p><p><br></p><p>Après</p>',
    '<p>Normal</p><p class="ql-indent-1">Retrait 1</p>',
    '<ul><li><p>Un</p><ul><li><p>Un.a</p></li></ul></li></ul><ol><li>Deux</li></ol>',
    '<p>Voir <a href="https://example.org/a?b=1&amp;c=2" rel="noopener noreferrer" target="_blank">le site</a>.</p>',
    '<p><a href="mailto:info@example.org">écrire</a></p>',
    '<p><a href="http://example.org/a" name="top">lien</a></p>',
    '<ol start="3" type="a"><li><p>Trois</p></li></ol>',
    'Texte « brut » &amp; l’été',
    // Quill's white space (step 15.5): tabs and repeated spaces.
    '<p>\tRetrait  et\t\ttabulations, <strong><u>gras souligné</u></strong>.</p><p><br></p><p>\t\tFin.</p>',
  ])('keeps %s', (html) => {
    expect(sanitizeHtml(html)).toBe(html)
  })

  it.each([
    ['<p onclick="steal()">a</p>', '<p>a</p>'],
    ['<p>a<script>steal()</script></p>', '<p>a</p>'],
    ['<img src="x" onerror="steal()">', ''],
    ['<a href="javascript:steal()">x</a>', '<a>x</a>'],
    ['<a href="//evil.example/x">x</a>', '<a>x</a>'],
    ['<p style="position:fixed">a</p>', '<p>a</p>'],
    ['<iframe src="https://evil.example"></iframe><style>p{}</style>', ''],
    ['<p>a<br/>b<br class="x" /></p>', '<p>a<br>b<br class="x"></p>'],
  ])('cleans %s', (html, expected) => {
    expect(sanitizeHtml(html)).toBe(expected)
  })

  it('is stable', () => {
    const once = sanitizeHtml('<p>a <b>b</b><br><span onmouseover="x()">c</span></p>')
    expect(sanitizeHtml(once)).toBe(once)
  })
})

describe('sanitizeRichTextValues', () => {
  const fields = [
    { id: 'notes', controlType: 'rich-text', parentId: 'c1', order: 0 },
    { id: 'suivi.detail', controlType: 'rich-text', parentId: 'c1', order: 1 },
    { id: 'titre', controlType: 'input', parentId: 'c1', order: 2 },
  ]

  it('sanitizes the rich text values only, nested ids included, without touching its input', () => {
    const values = {
      notes: '<p onclick="x()">a</p>',
      suivi: { detail: '<script>x()</script><p>b</p>', other: 1 },
      titre: '<b onclick="x()">texte brut</b>',
      date: new Date('2024-05-01T00:00:00.000Z'),
    }
    const input = structuredClone(values)
    expect(sanitizeRichTextValues(fields, values)).toEqual({
      notes: '<p>a</p>',
      suivi: { detail: '<p>b</p>', other: 1 },
      titre: '<b onclick="x()">texte brut</b>',
      date: new Date('2024-05-01T00:00:00.000Z'),
    })
    expect(values).toEqual(input)
  })

  it('leaves missing or non string values', () => {
    expect(sanitizeRichTextValues(fields, { notes: null })).toEqual({ notes: null })
  })

  it('sanitizes by the last node of a repeated id only, as the old app (step 15.4)', () => {
    const repeated = [
      { id: 'a', controlType: 'rich-text', parentId: 'c1', order: 0 },
      { id: 'a', controlType: 'input', parentId: 'c1', order: 1 },
      { id: 'b', controlType: 'input', parentId: 'c1', order: 2 },
      { id: 'b', controlType: 'rich-text', parentId: 'c1', order: 3 },
    ]
    expect(sanitizeRichTextValues(repeated, { a: '<p onclick="x()">a</p>', b: '<p onclick="x()">b</p>' })).toEqual({
      a: '<p onclick="x()">a</p>',
      b: '<p>b</p>',
    })
  })
})
