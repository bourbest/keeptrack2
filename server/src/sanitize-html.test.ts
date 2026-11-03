import { describe, expect, it } from 'vitest'
import { sanitizeHtml } from './sanitize-html'

describe('sanitizeHtml', () => {
  // What the editors write (Tiptap, and Quill's HTML in production) stays as it is.
  it.each([
    '<p>Texte <strong>gras</strong>, <em>italique</em>, <u>souligné</u>, <s>barré</s>.</p>',
    '<p>Avant</p><p><br></p><p>Après</p>',
    '<p>Normal</p><p class="ql-indent-1">Retrait 1</p>',
    '<ul><li><p>Un</p><ul><li><p>Un.a</p></li></ul></li></ul><ol><li>Deux</li></ol>',
    '<p>Voir <a href="https://example.org/a?b=1&amp;c=2" rel="noopener noreferrer" target="_blank">le site</a>.</p>',
    '<p><a href="mailto:info@example.org">écrire</a></p>',
    '<ol start="3" type="a"><li><p>Trois</p></li></ol>',
    'Texte « brut » &amp; l’été',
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
